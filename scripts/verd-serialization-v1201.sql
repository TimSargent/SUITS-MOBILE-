-- Deployment migration draft. Apply as a single transaction via Supabase migrations.
-- Only missing Verd starter editions are minted; no existing item or owner is rewritten.
lock table public.suits_collectible_decks, public.suits_collectible_cards in share row exclusive mode;
create or replace function suits_collectibles_private.award_verd_from_diamond()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.faction='Diamonds' and new.edition=1 and new.owner_user_id is not null and new.card_count=13 then
  insert into public.suits_collectible_decks
   (faction,edition,serial,owner_user_id,card_count,original_signup_at,foil_positions,art_variant)
  values('Verd',1,new.serial,new.owner_user_id,13,new.original_signup_at,'{}'::smallint[],'standard')
  on conflict(owner_user_id,faction,edition) do nothing;
 end if;
 return new;
end $$;
revoke all on function suits_collectibles_private.award_verd_from_diamond() from public,anon,authenticated;
drop trigger if exists suits_award_verd_on_diamond on public.suits_collectible_decks;
create trigger suits_award_verd_on_diamond after insert on public.suits_collectible_decks
for each row when (new.faction='Diamonds' and new.edition=1)
execute function suits_collectibles_private.award_verd_from_diamond();

do $backfill$
declare before_ids text[]; before_hash text; after_hash text; missing integer; actual integer;
begin
 select array_agg(card_id),md5(string_agg(to_jsonb(c)::text,',' order by card_id)) into before_ids,before_hash
 from public.suits_collectible_cards c;
 select count(*) into missing
 from public.suits_collectible_decks d
 join auth.users u on d.owner_user_id=u.id
 where d.faction='Diamonds' and d.edition=1 and d.card_count=13 and u.email_confirmed_at is not null
 and u.is_anonymous is not true and not exists(
  select 1 from public.suits_collectible_decks v where v.faction='Verd' and v.edition=1 and v.owner_user_id=d.owner_user_id);
 insert into public.suits_collectible_decks
  (faction,edition,serial,owner_user_id,card_count,original_signup_at,foil_positions,art_variant)
 select 'Verd',1,d.serial,d.owner_user_id,13,d.original_signup_at,'{}'::smallint[],'standard'
 from public.suits_collectible_decks d join auth.users u on d.owner_user_id=u.id
 where d.faction='Diamonds' and d.edition=1 and d.card_count=13 and u.email_confirmed_at is not null
 and u.is_anonymous is not true
 order by d.serial
 on conflict(owner_user_id,faction,edition) do nothing;
 select md5(string_agg(to_jsonb(c)::text,',' order by card_id)) into after_hash
 from public.suits_collectible_cards c where card_id=any(before_ids);
 if before_hash is distinct from after_hash then raise exception 'Existing card history, finish, ID or owner changed'; end if;
 select count(*) into actual from public.suits_collectible_cards where not(card_id=any(coalesce(before_ids,'{}'::text[])));
 if actual<>missing*13 or exists(
  select 1 from public.suits_collectible_cards c where not(c.card_id=any(coalesce(before_ids,'{}'::text[])))
   and (c.faction<>'Verd' or c.art_variant<>'standard' or cardinality(c.foil_positions)<>0 or c.owner_user_id is null)
 ) then raise exception 'Unexpected mint delta or finish'; end if;
 if exists(
 select 1 from public.suits_collectible_decks d join auth.users u on d.owner_user_id=u.id
 where d.faction='Diamonds' and d.edition=1 and d.card_count=13 and u.email_confirmed_at is not null and u.is_anonymous is not true
 and (not exists(select 1 from public.suits_collectible_decks v where v.faction='Verd' and v.edition=1 and v.owner_user_id=d.owner_user_id and v.serial=d.serial and v.original_signup_at=d.original_signup_at)
 or (select count(*) from public.suits_collectible_cards c where c.faction='Verd' and c.edition=1 and c.serial=d.serial)<>13)
 ) then raise exception 'Incomplete Verd First Edition issuance'; end if;
end $backfill$;

CREATE OR REPLACE FUNCTION suits_collectibles_private.snapshot_cards(u uuid, m text, mid text, f text, loadout text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare data jsonb; sel jsonb; i integer; c record; wanted jsonb;
begin
 if u is null or f is null or f not in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline') then return;end if;
 if exists(select 1 from suits_collectibles_private.match_card_slots s where s.mode=m and s.match_id=mid and s.owner_user_id=u) then return;end if;
 select l.data into data from public.suits_deck_loadouts l where l.user_id=u;
 select value->'cardSelections' into sel from jsonb_array_elements(coalesce(data->'decks','[]')) where value->>'id'=coalesce(loadout,data->>'active') and value->>'faction'=f limit 1;
 for i in 1..13 loop
  wanted=sel->i::text;
  select x.edition,x.serial into c from public.suits_collectible_cards x where x.owner_user_id=u and x.faction=f and x.card_position=i and (wanted is null or x.card_id=wanted#>>'{}') order by x.edition,x.serial limit 1;
  insert into suits_collectibles_private.match_card_slots values(m,mid,u,f,i,c.edition,c.serial) on conflict do nothing;
 end loop;
end $function$;
revoke all on function suits_collectibles_private.snapshot_cards(uuid,text,text,text,text) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION suits_appearance_private.revealed_cards(p_mode text, p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  viewer uuid:=auth.uid(); st jsonb; ver integer; roster jsonb;
  result jsonb:='[]'::jsonb; seat jsonb; owner_seat jsonb; token jsonb;
  idx integer; pos integer; raw integer; rank integer; owner_id uuid;
  seat_id uuid; owner_faction text; swap jsonb; ambiguous boolean; appearance jsonb;
begin
  if viewer is null or p_match_id is null then return null; end if;
  if p_mode='warfare' then
    select m.state,m.version,
      jsonb_build_array(m.state->'players'->0||jsonb_build_object('id',m.p1),
                        m.state->'players'->1||jsonb_build_object('id',m.p2))
      into st,ver,roster
    from public.suits_pvp_matches m
    where m.id=p_match_id and viewer in(m.p1,m.p2) and m.status in ('active','finished');
  elsif p_mode='tables' then
    select m.state,m.version,m.state->'players' into st,ver,roster
    from public.suits_table_matches m
    where m.id=p_match_id and m.status in ('active','finished')
      and jsonb_typeof(m.state->'players')='array'
      and exists(select 1 from jsonb_array_elements(m.state->'players') p where p->>'id'=viewer::text);
  else return null;
  end if;
  if st is null or jsonb_typeof(roster) is distinct from 'array' then return null; end if;
  swap:=st->'infiltrationSwap';
  for seat,idx in select x,(n-1)::integer from jsonb_array_elements(roster) with ordinality t(x,n) loop
    if jsonb_typeof(seat->'played') is distinct from 'array' then continue; end if;
    seat_id:=(seat->>'id')::uuid;
    for token,pos in select x,(n-1)::integer from jsonb_array_elements(seat->'played') with ordinality t(x,n) loop
      if jsonb_typeof(token) is distinct from 'number' or token::text !~ '^-?[0-9]{1,9}$' then continue; end if;
      raw:=token::text::integer;
      rank:=case when raw in (103,106,108) then raw when raw between 500 and 503 then 500 when raw between 520 and 523 then 520 else suits_collectibles_private.legacy_rank(raw) end;
      if rank is null then continue; end if;
      owner_id:=seat_id;
      if p_mode='warfare' and jsonb_typeof(swap)='object' and
         ((swap->>'side'=idx::text and swap->>'ownSlot'=pos::text) or
          (swap->>'side'<>idx::text and swap->>'enemySlot'=pos::text)) then
        owner_id:=(roster->(1-idx)->>'id')::uuid;
      elsif p_mode='tables' and jsonb_typeof(seat->'owners')='array' then
        owner_id:=coalesce((seat->'owners'->>pos)::uuid,seat_id);
      end if;
      select x into owner_seat from jsonb_array_elements(roster) x where x->>'id'=owner_id::text;
      if not found then continue; end if;
      owner_faction:=owner_seat->>'faction';
      if suits_collectibles_private.legacy_origin(raw,owner_faction) is distinct from owner_faction then continue; end if;
      if rank in (103,106,108) and owner_faction is distinct from 'Alien Collective' then continue; end if;
      if rank in (500,520) and owner_faction is distinct from 'Crystalline' then continue; end if;
      -- Annex tokens don't encode an original account when factions match. Do not
      -- falsely attribute an ambiguous transferred collectible to another player.
      if raw<=-1000000 then
        if p_mode='warfare' then
          ambiguous:=exists(select 1 from jsonb_array_elements(coalesce(st->'universalEvents','[]')) e
            where e->>'kind'='annex' and coalesce(e->>'miss','false')<>'true');
        else
          ambiguous:=exists(select 1 from jsonb_array_elements(coalesce(st->'abilityEvents','[]')) e
            where e->>'kind'='annex' and e->>'round'=st->>'round'
              and seat_id::text in(e->>'actor',e->>'target'));
        end if;
        if ambiguous then continue; end if;
      end if;
      -- Repeated Drones and Demons have no physical combat-slot identity.
      -- Reveal a finish only when the entire corresponding snapshot group is foil.
      if owner_faction='Alien Collective' and rank in (106,108) then
        select jsonb_build_object('faction','Alien Collective','visual_foil',true) into appearance
        from suits_collectibles_private.match_card_slots s
        join public.suits_collectible_cards c using(faction,edition,serial,card_position)
        where s.mode=p_mode and s.match_id=p_match_id::text and s.owner_user_id=owner_id
          and s.faction=owner_faction
          and ((rank=106 and s.card_position between 1 and 7) or (rank=108 and s.card_position between 8 and 12))
        having count(*)=case when rank=106 then 7 else 5 end
          and bool_and(c.card_position=any(c.foil_positions));
        if found then result:=result||jsonb_build_array(jsonb_build_object(
          'seat',seat_id,'slot',pos,'rank',raw,'appearance',appearance)); end if;
        continue;
      end if;
      select jsonb_build_object('faction',c.faction,'edition',c.edition,'serial',c.serial,
        'card_position',c.card_position,'card_count',c.card_count,'owner_user_id',s.owner_user_id,
        'foil_positions',c.foil_positions,'art_variant',c.art_variant,'card_id',c.card_id)
      into appearance
      from suits_collectibles_private.match_card_slots s
      join public.suits_collectible_cards c using(faction,edition,serial,card_position)
      where s.mode=p_mode and s.match_id=p_match_id::text and s.owner_user_id=owner_id
        and s.faction=owner_faction and s.card_position=case when rank=14 then 1 when rank=103 and owner_faction='Alien Collective' then 13 when rank=500 and owner_faction='Crystalline' then 12 when rank=520 and owner_faction='Crystalline' then 13 else rank end;
      if found then result:=result||jsonb_build_array(jsonb_build_object(
        'seat',seat_id,'slot',pos,'rank',raw,'appearance',appearance)); end if;
    end loop;
  end loop;
  return jsonb_build_object('version',ver,'round',(st->>'round')::integer,'slots',result);
end $function$;
revoke all on function suits_appearance_private.revealed_cards(text,uuid) from public,anon,authenticated;

