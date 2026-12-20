-- Automatic, server-side serialized card integrity checks.
-- The existing primary key and unique(card_id) remain the final enforcement layer.
-- Never count a repeated rank, foil, saved preset or historical match as another card.
create function public.suits_card_integrity_audit(
 p_faction text default null, p_edition smallint default null, p_serial integer default null
) returns jsonb
language sql stable security definer set search_path='' as $$
 with registry as (
   select d.faction,d.edition,d.serial,d.card_count
   from public.suits_collectible_decks d
   where (p_faction is null or d.faction=p_faction)
     and (p_edition is null or d.edition=p_edition)
     and (p_serial is null or d.serial=p_serial)
 ), expected as (
   select d.faction,d.edition,d.serial,n::smallint as card_position
   from registry d cross join lateral generate_series(1,d.card_count::integer) as x(n)
 ), cards as (
   select c.faction,c.edition,c.serial,c.card_position,c.card_id
   from public.suits_collectible_cards c
   where (p_faction is null or c.faction=p_faction)
     and (p_edition is null or c.edition=p_edition)
     and (p_serial is null or c.serial=p_serial)
 ), issuance as (
   select c.card_id,count(h.sequence) filter(where h.event_kind='issued') as issued_count
   from cards c left join suits_collectibles_private.card_provenance h
    using(faction,edition,serial,card_position)
   group by c.card_id
 ), issues as (
   select jsonb_build_object('kind','duplicate_card_id','card_id',card_id,'copies',count(*)) as issue
   from cards group by card_id having count(*)>1
   union all
   select jsonb_build_object('kind','missing_card','faction',e.faction,'edition',e.edition,'serial',e.serial,'position',e.card_position)
   from expected e left join cards c using(faction,edition,serial,card_position) where c.card_id is null
   union all
   select jsonb_build_object('kind','unregistered_card','card_id',c.card_id)
   from cards c left join expected e using(faction,edition,serial,card_position) where e.card_position is null
   union all
   select jsonb_build_object('kind','unexpected_issuance_history','card_id',card_id,'issuances',issued_count)
   from issuance where issued_count<>1
 )
 select jsonb_build_object(
   'ok',not exists(select 1 from issues),
   'decks',(select count(*) from registry),
   'expected_cards',(select count(*) from expected),
   'registered_cards',(select count(*) from cards),
   'issue_count',(select count(*) from issues),
   'issues',coalesce((select jsonb_agg(issue order by issue::text) from issues),'[]'::jsonb)
 )
$$;
revoke all on function public.suits_card_integrity_audit(text,smallint,integer) from public,anon,authenticated;
grant execute on function public.suits_card_integrity_audit(text,smallint,integer) to service_role;

-- The rejected write rolls back. PostgreSQL LOG messages do not roll back with it.
-- Keep the incident marker stable for log search/alerting. Do not expose it through a player RPC.
create function suits_collectibles_private.log_card_integrity_incident(
 p_reason text,p_faction text,p_edition smallint,p_serial integer,p_position smallint
) returns void language plpgsql security definer set search_path='' as $$
declare details jsonb;
begin
 select public.suits_card_integrity_audit(p_faction,p_edition,p_serial) into details;
 raise log 'SUITS_CARD_INTEGRITY_AUDIT %',jsonb_build_object(
  'reason',p_reason,'faction',p_faction,'edition',p_edition,'serial',p_serial,
  'position',p_position,'actor_user_id',auth.uid(),'constraint_audit',details,
  'current_owner_user_id',(select c.owner_user_id from public.suits_collectible_cards c
    where (c.faction,c.edition,c.serial,c.card_position)=(p_faction,p_edition,p_serial,p_position))
 );
end $$;
revoke all on function suits_collectibles_private.log_card_integrity_incident(text,text,smallint,integer,smallint) from public,anon,authenticated;

-- Serialize checks for a single identity, including two concurrent mint attempts.
-- The database uniqueness constraints still protect writes at every isolation level.
create function suits_collectibles_private.guard_card_identity()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
   if (old.faction,old.edition,old.serial,old.card_position) is distinct from
      (new.faction,new.edition,new.serial,new.card_position) then
     perform suits_collectibles_private.log_card_integrity_incident(
       'identity_mutation',old.faction,old.edition,old.serial,old.card_position);
     raise exception 'Serialized card identity cannot be changed' using errcode='23514';
   end if;
   return new;
 end if;
 -- Generated card_id is not available in BEFORE INSERT; use its permanent source key.
 -- Null keys remain invalid under the existing NOT NULL constraints.
 if new.faction is null or new.edition is null or new.serial is null or new.card_position is null then
   return new;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(
   new.faction||':'||new.edition::text||':'||new.serial::text||':'||new.card_position::text,742167));
 if exists(select 1 from public.suits_collectible_cards c
   where (c.faction,c.edition,c.serial,c.card_position)=(new.faction,new.edition,new.serial,new.card_position)) then
   perform suits_collectibles_private.log_card_integrity_incident(
      'duplicate_mint',new.faction,new.edition,new.serial,new.card_position);
   raise exception 'Serialized card already exists; integrity audit triggered'
     using errcode='23505',constraint='suits_card_identity_guard';
 end if;
 return new;
end $$;
revoke all on function suits_collectibles_private.guard_card_identity() from public,anon,authenticated;
create trigger suits_guard_card_identity before insert or update of faction,edition,serial,card_position
on public.suits_collectible_cards for each row execute function suits_collectibles_private.guard_card_identity();

-- Preserve normal metadata updates: the previous mint function used INSERT ... ON CONFLICT
-- for both creation and foil/art refresh. An update must never re-mint a card, reset its owner,
-- or generate a second issuance record. Missing inventory is an integrity incident instead.
create or replace function suits_collectibles_private.issue_individual_cards()
returns trigger language plpgsql security definer set search_path='' as $$
declare affected integer; violated text;
begin
 if tg_op='UPDATE' then
   update public.suits_collectible_cards c
   set foil_positions=case when c.card_position=any(new.foil_positions) then array[c.card_position] else '{}'::smallint[] end,
       foil_awarded_at=case when c.card_position=any(new.foil_positions) then new.foil_awarded_at end,
       art_variant=new.art_variant
   where (c.faction,c.edition,c.serial)=(new.faction,new.edition,new.serial);
   get diagnostics affected=row_count;
   if affected<>new.card_count then
     perform suits_collectibles_private.log_card_integrity_incident(
       'incomplete_registry',new.faction,new.edition,new.serial,null);
     raise exception 'Incomplete serialized card registry; integrity audit triggered';
   end if;
   return new;
 end if;
 begin
   insert into public.suits_collectible_cards(faction,edition,serial,card_position,owner_user_id,original_signup_at,awarded_at,foil_positions,foil_awarded_at,art_variant)
   select new.faction,new.edition,new.serial,p,new.owner_user_id,new.original_signup_at,new.awarded_at,
     case when p=any(new.foil_positions) then array[p::smallint] else '{}'::smallint[] end,
     case when p=any(new.foil_positions) then new.foil_awarded_at end,new.art_variant
   from generate_series(1,new.card_count::integer) p;
 exception when unique_violation then
   get stacked diagnostics violated=constraint_name;
   if violated is distinct from 'suits_card_identity_guard' then
     perform suits_collectibles_private.log_card_integrity_incident(
       'mint_unique_constraint',new.faction,new.edition,new.serial,null);
   end if;
   raise;
 end;
 return new;
end $$;
revoke all on function suits_collectibles_private.issue_individual_cards() from public,anon,authenticated;

-- Run a baseline audit at migration time; report any historic discrepancy without
-- automatically removing player assets or changing owners.
do $$
declare report jsonb:=public.suits_card_integrity_audit();
begin
 if not (report->>'ok')::boolean then
   raise log 'SUITS_CARD_INTEGRITY_AUDIT %',jsonb_build_object('reason','baseline','constraint_audit',report);
 end if;
end $$;
