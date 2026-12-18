-- Individual card ownership, immutable identity, private match equipment snapshots.
create table public.suits_collectible_cards (
 faction text not null, edition smallint not null, serial integer not null,
 card_position smallint not null check(card_position between 1 and 13),
 owner_user_id uuid references public.suits_accounts(user_id) on delete set null,
 card_count smallint not null default 13 check(card_count=13),
 original_signup_at timestamptz, awarded_at timestamptz not null,
 foil_positions smallint[] not null default '{}', foil_awarded_at timestamptz, art_variant text,
 card_id text generated always as ((case faction when 'Diamonds' then 'DIA' when 'Verd' then 'VERD' when 'Afton Down' then 'AFTON' else upper(replace(faction,' ','')) end)||'-'||lpad(edition::text,2,'0')||'-'||lpad(serial::text,5,'0')||'-'||lpad(card_position::text,2,'0')) stored,
 primary key(faction,edition,serial,card_position), unique(card_id),
 foreign key(faction,edition,serial) references public.suits_collectible_decks(faction,edition,serial)
);
alter table public.suits_collectible_cards enable row level security;
revoke all on public.suits_collectible_cards from anon,authenticated;
grant select on public.suits_collectible_cards to authenticated;
create policy "Read owned individual cards" on public.suits_collectible_cards for select to authenticated using(owner_user_id=(select auth.uid()));
create index suits_collectible_cards_owner on public.suits_collectible_cards(owner_user_id,faction,card_position);
insert into public.suits_collectible_cards(faction,edition,serial,card_position,owner_user_id,original_signup_at,awarded_at,foil_positions,foil_awarded_at,art_variant)
select d.faction,d.edition,d.serial,p,d.owner_user_id,d.original_signup_at,d.awarded_at,case when p=any(d.foil_positions) then array[p::smallint] else '{}'::smallint[] end,case when p=any(d.foil_positions) then d.foil_awarded_at end,d.art_variant
from public.suits_collectible_decks d cross join lateral generate_series(1,d.card_count::integer) p;
create table suits_collectibles_private.card_provenance(
 sequence bigint generated always as identity primary key, faction text not null, edition smallint not null,serial integer not null,card_position smallint not null,owner_name text,event_kind text not null,recorded_at timestamptz not null,
 foreign key(faction,edition,serial,card_position) references public.suits_collectible_cards(faction,edition,serial,card_position)
);
alter table suits_collectibles_private.card_provenance enable row level security;
revoke all on suits_collectibles_private.card_provenance from public,anon,authenticated;
insert into suits_collectibles_private.card_provenance(faction,edition,serial,card_position,owner_name,event_kind,recorded_at)
select h.faction,h.edition,h.serial,c.card_position,h.owner_name,h.event_kind,h.recorded_at
from suits_collectibles_private.deck_provenance h join public.suits_collectible_cards c using(faction,edition,serial) order by h.sequence;
create function suits_collectibles_private.card_ownership_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' or old.owner_user_id is distinct from new.owner_user_id then
 insert into suits_collectibles_private.card_provenance(faction,edition,serial,card_position,owner_name,event_kind,recorded_at)
 values(new.faction,new.edition,new.serial,new.card_position,(select screen_name from public.suits_accounts where user_id=new.owner_user_id),case when tg_op='INSERT' then 'issued' when new.owner_user_id is null then 'retired' else 'transferred' end,case when tg_op='INSERT' then new.awarded_at else now() end);
 end if;
 return new;
end $$;
create trigger suits_individual_provenance after insert or update of owner_user_id on public.suits_collectible_cards for each row execute function suits_collectibles_private.card_ownership_history();
create function suits_collectibles_private.issue_individual_cards() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.suits_collectible_cards(faction,edition,serial,card_position,owner_user_id,original_signup_at,awarded_at,foil_positions,foil_awarded_at,art_variant)
 select new.faction,new.edition,new.serial,p,new.owner_user_id,new.original_signup_at,new.awarded_at,case when p=any(new.foil_positions) then array[p::smallint] else '{}'::smallint[] end,case when p=any(new.foil_positions) then new.foil_awarded_at end,new.art_variant
 from generate_series(1,new.card_count::integer) p
 on conflict(faction,edition,serial,card_position) do update set foil_positions=excluded.foil_positions,foil_awarded_at=excluded.foil_awarded_at,art_variant=excluded.art_variant;
 return new;
end $$;
create trigger suits_issue_individual_cards after insert or update of foil_positions,foil_awarded_at,art_variant on public.suits_collectible_decks for each row execute function suits_collectibles_private.issue_individual_cards();
alter policy "Append current owned card observations" on public.suits_collectible_card_events with check(owner_user_id=(select auth.uid()) and exists(select 1 from public.suits_collectible_cards c where (c.faction,c.edition,c.serial,c.card_position)=(suits_collectible_card_events.faction,suits_collectible_card_events.edition,suits_collectible_card_events.serial,suits_collectible_card_events.card_position) and c.owner_user_id=(select auth.uid())));
alter policy "Read current owned card events" on public.suits_collectible_card_events using(owner_user_id=(select auth.uid()) and exists(select 1 from public.suits_collectible_cards c where (c.faction,c.edition,c.serial,c.card_position)=(suits_collectible_card_events.faction,suits_collectible_card_events.edition,suits_collectible_card_events.serial,suits_collectible_card_events.card_position) and c.owner_user_id=(select auth.uid())));
-- Save only actual owned cards, one rank per slot; no client ownership mutation.
create function suits_collectibles_private.validate_card_loadout() returns trigger language plpgsql security definer set search_path='' as $$
declare d jsonb; k text; v jsonb;
begin
 for d in select value from jsonb_array_elements(coalesce(new.data->'decks','[]')) loop
  if not d?'cardSelections' then continue;end if;
  if jsonb_typeof(d->'cardSelections')<>'object' then raise exception 'Invalid card slots';end if;
  for k,v in select key,value from jsonb_each(d->'cardSelections') loop
   if k !~ '^([1-9]|1[0-3])$' then raise exception 'Invalid card rank';end if;
   if v='null'::jsonb then continue;end if;
   if jsonb_typeof(v)<>'string' or not exists(select 1 from public.suits_collectible_cards c where c.card_id=v#>>'{}' and c.owner_user_id=new.user_id and c.faction=d->>'faction' and c.card_position=k::integer) then raise exception 'Selected card is not owned or does not match this slot' using errcode='42501';end if;
  end loop;
 end loop;return new;
end $$;
create trigger suits_validate_card_loadout before insert or update of data on public.suits_deck_loadouts for each row execute function suits_collectibles_private.validate_card_loadout();
create table suits_collectibles_private.match_card_slots(
 mode text not null,match_id text not null,owner_user_id uuid not null,faction text not null,card_position smallint not null,edition smallint,serial integer,
 primary key(mode,match_id,owner_user_id,card_position),
 foreign key(faction,edition,serial,card_position) references public.suits_collectible_cards(faction,edition,serial,card_position)
);
alter table suits_collectibles_private.match_card_slots enable row level security;
revoke all on suits_collectibles_private.match_card_slots from public,anon,authenticated;
create function suits_collectibles_private.snapshot_cards(u uuid,m text,mid text,f text,loadout text default null) returns void language plpgsql security definer set search_path='' as $$
declare data jsonb; sel jsonb; i integer; c record; wanted jsonb;
begin
 if u is null or f is null or f not in ('Diamonds','Verd','Afton Down') then return;end if;
 if exists(select 1 from suits_collectibles_private.match_card_slots s where s.mode=m and s.match_id=mid and s.owner_user_id=u) then return;end if;
 select l.data into data from public.suits_deck_loadouts l where l.user_id=u;
 select value->'cardSelections' into sel from jsonb_array_elements(coalesce(data->'decks','[]')) where value->>'id'=coalesce(loadout,data->>'active') and value->>'faction'=f limit 1;
 for i in 1..13 loop
  wanted=sel->i::text;
  select x.edition,x.serial into c from public.suits_collectible_cards x where x.owner_user_id=u and x.faction=f and x.card_position=i and (wanted is null or x.card_id=wanted#>>'{}') order by x.edition,x.serial limit 1;
  insert into suits_collectibles_private.match_card_slots values(m,mid,u,f,i,c.edition,c.serial) on conflict do nothing;
 end loop;
end $$;
create function public.suits_match_collectibles(p_mode text,p_match_id text,p_faction text default null,p_loadout_id text default null) returns setof public.suits_collectible_cards language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'Not signed in';end if;
 if p_mode in ('career','competitive','practice') and p_faction is not null and p_match_id ~ '^[0-9a-f-]{36}$' then
  perform suits_collectibles_private.snapshot_cards(u,p_mode,p_match_id,p_faction,p_loadout_id);
 end if;
 return query select c.* from suits_collectibles_private.match_card_slots s join public.suits_collectible_cards c using(faction,edition,serial,card_position) where s.mode=p_mode and s.match_id=p_match_id and s.owner_user_id=u and c.owner_user_id=u order by c.card_position;
end $$;
revoke all on function public.suits_match_collectibles(text,text,text,text) from public,anon,authenticated;
grant execute on function public.suits_match_collectibles(text,text,text,text) to authenticated;
create function suits_collectibles_private.snapshot_online_cards() returns trigger language plpgsql security definer set search_path='' as $$
declare p jsonb;
begin
 if new.status<>'active' then return new;end if;
 if tg_table_name='suits_pvp_matches' then
 perform suits_collectibles_private.snapshot_cards(new.p1,'warfare',new.id::text,new.state->'players'->0->>'faction');
 perform suits_collectibles_private.snapshot_cards(new.p2,'warfare',new.id::text,new.state->'players'->1->>'faction');
 else
 for p in select value from jsonb_array_elements(new.state->'players') loop
 perform suits_collectibles_private.snapshot_cards((p->>'id')::uuid,'tables',new.id::text,p->>'faction');
 end loop;
 end if;
 return new;
end $$;
create trigger suits_snapshot_warfare_cards after insert or update of status on public.suits_pvp_matches for each row execute function suits_collectibles_private.snapshot_online_cards();
create trigger suits_snapshot_tables_cards after insert or update of status on public.suits_table_matches for each row execute function suits_collectibles_private.snapshot_online_cards();
-- Legacy matches without a snapshot retain original-issued attribution.
create function suits_collectibles_private.legacy_card_slot(u uuid,m text,mid text,f text,pos integer,started timestamptz) returns table(edition smallint,serial integer) language sql stable security definer set search_path='' as $$
 select s.edition,s.serial from suits_collectibles_private.match_card_slots s where s.owner_user_id=u and s.mode=m and s.match_id=mid and s.faction=f and s.card_position=pos and s.serial is not null
 union all
 select c.edition,c.serial from public.suits_collectible_cards c where c.owner_user_id=u and c.faction=f and c.card_position=pos and c.awarded_at<=started
 and not exists(select 1 from suits_collectibles_private.match_card_slots s where s.owner_user_id=u and s.mode=m and s.match_id=mid)
 and not exists(select 1 from suits_collectibles_private.card_provenance h where (h.faction,h.edition,h.serial,h.card_position)=(c.faction,c.edition,c.serial,c.card_position) and h.event_kind<>'issued' and h.recorded_at>started)
 order by edition,serial limit 1
$$;
create or replace function suits_collectibles_private.capture_duel(p_match text,p_mode text,p_users uuid[],p_factions jsonb,p_rounds jsonb,p_events jsonb,p_winner integer,p_start timestamptz,p_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare d record; chosen_card record; r jsonb; ev jsonb; raw integer; rank integer; a text; i integer; rn integer; cards jsonb; eventlist jsonb;
 seen integer[]; seen_abilities text[]; card_rank integer; abilities text[]; finisher integer; round_won boolean; ko boolean; ambiguous boolean; contains_card boolean; contribution integer; slotidx integer; cardval integer; combo boolean; comeback boolean;
begin
 if p_mode not in ('career','competitive','practice','warfare') or (p_winner is null or p_winner not in (-1,0,1)) or jsonb_typeof(p_rounds)<>'array' then return; end if;
 for i in 0..1 loop
  if p_users[i+1] is null then continue; end if;
  select p_factions->>i as faction into d;
  if d.faction not in ('Diamonds','Verd','Afton Down') then continue;end if;
  for r in select value from jsonb_array_elements(p_rounds) loop
   rn=(r->>'round')::integer; if rn not between 1 and 100 then continue; end if;
   cards=coalesce(r->'cards'->i,'[]'::jsonb);
   if jsonb_typeof(cards)<>'array' then continue; end if;
   select coalesce(jsonb_agg(e order by n),'[]'::jsonb) into eventlist from jsonb_array_elements(coalesce(p_events,'[]'::jsonb)) with ordinality t(e,n)
    where e->>'round'=rn::text and e->>'side'=i::text;
   ambiguous=coalesce(jsonb_typeof(r->'infiltration')='object',false) or exists(select 1 from jsonb_array_elements(coalesce(r->'universalEvents','[]')) e where e->>'kind'='annex' and coalesce(e->>'miss','false')<>'true') or coalesce(r->'abilities' ? 'annex',false);
   seen='{}';finisher=null;
   for ev in select value from jsonb_array_elements(eventlist) loop
    if ev->>'kind' not in ('deploy','infiltration') or coalesce(ev->>'rank','') !~ '^-?[0-9]{1,10}$' then continue; end if;
    raw=(ev->>'rank')::integer;rank=suits_collectibles_private.legacy_rank(raw);
    if rank is null or suits_collectibles_private.legacy_origin(raw,d.faction)<>d.faction then continue; end if;
    if ev->>'kind'='deploy' and r->'infiltration'->>'side'=i::text and ev->>'slot'=r->'infiltration'->>'ownSlot' then continue; end if;
    if not rank=any(seen) then seen=array_append(seen,rank);end if;
    finisher=rank;
   end loop;
   if not ambiguous then
    for ev in select value from jsonb_array_elements(cards) loop
     if ev::text !~ '^-?[0-9]{1,10}$' then continue; end if;
     raw=ev::text::integer;rank=suits_collectibles_private.legacy_rank(raw);
     if rank is not null and suits_collectibles_private.legacy_origin(raw,d.faction)=d.faction and not rank=any(seen) then seen=array_append(seen,rank); end if;
    end loop;
   end if;
   -- Require actual last settled card to agree with the last recorded deployment.
   if ambiguous or jsonb_array_length(cards)=0 or coalesce((cards->>-1),'') !~ '^-?[0-9]{1,10}$' or suits_collectibles_private.legacy_rank((cards->>-1)::integer) is distinct from finisher then finisher=null;end if;
   round_won=case when coalesce(r->>'warp','false')='true' or r->'abilities' ? 'warp-world' then (r->'scores'->>i)::integer < (r->'scores'->>(1-i))::integer else (r->'scores'->>i)::integer > (r->'scores'->>(1-i))::integer end;
   ko=coalesce(round_won,false) and p_winner=i and rn=(p_rounds->-1->>'round')::integer and (r->'life'->>(1-i))::integer=0 and (r->'damage'->>(1-i))::integer>0 and not coalesce(r->'allIn'->'failed'->>(1-i)='true',false) and not (r ? 'massExtinction');
   comeback=coalesce(round_won,false) and coalesce((r->'life'->>i)::integer,0)>0 and coalesce((r->'life'->>i)::integer,100)+coalesce((r->'damage'->>i)::integer,0)<=3;
   combo=coalesce(((r->'details'->i->>'smallStraight')::integer>0),false) or coalesce(r->'details'->i->'signature' not in ('null'::jsonb,'false'::jsonb),false) or (d.faction='Afton Down' and jsonb_array_length(cards)>=3 and coalesce((r->'details'->i->>'faction')::integer,0)>0);
   for card_rank in 2..14 loop
    abilities='{}';contribution=0;contains_card=card_rank=any(seen);
    -- Only direct successful card uses, not every card in the ability's engagement.
    if card_rank=2 and r->'infiltration'->>'side'=i::text then abilities=array_append(abilities,'infiltration');contains_card=true;end if;
    for ev in select value from jsonb_array_elements(eventlist) loop
     if coalesce(ev->>'rank','') !~ '^-?[0-9]{1,10}$' then continue;end if;
     raw=(ev->>'rank')::integer;rank=suits_collectibles_private.legacy_rank(raw);a=ev->>'ability';
     if rank=card_rank and ev->>'kind'='deploy' and suits_collectibles_private.legacy_origin(raw,d.faction)=d.faction then
      if raw<=-1000000 and ((-raw::bigint-1000000)%4 & 2)=2 or a='zombify' then abilities=array_append(abilities,'zombify');end if;
      if raw<=-1000000 and ((-raw::bigint-1000000)%4 & 1)=1 or a='illegal-upgrade' then abilities=array_append(abilities,'illegal-upgrade');end if;
     end if;
     if ev->>'kind'='tactic' and a in ('symbiosis','undying-roots') and (rank=card_rank or ev->>'otherRank'=card_rank::text) then abilities=array_append(abilities,a);end if;
     if ev->>'kind'='prepare' and a in ('mutation','overclock','recall','retreat') and rank=card_rank then abilities=array_append(abilities,a);end if;
    end loop;
    if r->'abilities'->>i in ('mutation','overclock') and contains_card and r->'targets'->>i=card_rank::text then abilities=array_append(abilities,r->'abilities'->>i);end if;
    for ev in select value from jsonb_array_elements(coalesce(r->'recon','[]')) loop
     if ev->>'side'=i::text and ev->>'ownRank'=card_rank::text then abilities=array_append(abilities,'advanced');end if;
    end loop;
    for ev in select value from jsonb_array_elements(coalesce(r->'verdDiscard','[]')) loop
     if ev->>'side'=i::text and ev->>'ability'='symbiosis' and (ev->>'rank'=card_rank::text or ev->>'other'=card_rank::text) then abilities=array_append(abilities,'symbiosis');end if;
    end loop;
    for ev in select value from jsonb_array_elements(coalesce(r->'undyingRoots','[]')) loop
     if ev->>'side'=i::text and ev->>'rank'=card_rank::text then abilities=array_append(abilities,'undying-roots');end if;
    end loop;
    for ev in select value from jsonb_array_elements(coalesce(r->'symbiosisSacrifice','[]')) loop
     if ev->>'side'=i::text and ev->>'rank'=card_rank::text then abilities=array_append(abilities,'symbiosis');end if;
    end loop;
    if not ambiguous then
     for ev,slotidx in select c,(n-1)::integer from jsonb_array_elements(cards) with ordinality t(c,n) loop
      if ev::text !~ '^-?[0-9]{1,10}$' then continue;end if;
      raw=ev::text::integer;
      if suits_collectibles_private.legacy_rank(raw)=card_rank and suits_collectibles_private.legacy_origin(raw,d.faction)=d.faction then
       cardval=case when card_rank=14 then 11 when card_rank>=10 then 10 else card_rank end;
       contribution=greatest(contribution,cardval);
       if raw<=-1000000 and ((-raw::bigint-1000000)%4 & 2)=2 then abilities=array_append(abilities,'zombify');end if;
       if raw<=-1000000 and ((-raw::bigint-1000000)%4 & 1)=1 then abilities=array_append(abilities,'illegal-upgrade');end if;
      end if;
     end loop;
    end if;
    if not contains_card and cardinality(abilities)=0 then continue;end if;
    select * into chosen_card from suits_collectibles_private.legacy_card_slot(p_users[i+1],p_mode,p_match,d.faction,case when card_rank=14 then 1 else card_rank end,p_start);
    if not found then continue;end if;
    insert into suits_collectibles_private.card_legacy_rounds(faction,edition,serial,card_position,mode,match_id,round_no,deployed,combat_value,round_finisher,final_blow,combo_completed,comeback_win,abilities,outcome,recorded_at)
    values(d.faction,chosen_card.edition,chosen_card.serial,case when card_rank=14 then 1 else card_rank end,p_mode,p_match,rn,contains_card,contribution,coalesce(finisher=card_rank and round_won,false),coalesce(finisher=card_rank and ko,false),coalesce(finisher=card_rank and combo,false),coalesce(contains_card and comeback,false),array(select distinct x from unnest(abilities) x order by x),case when p_winner=i then 'win' when p_winner=-1 then 'draw' else 'loss' end,p_at)
    on conflict(faction,edition,serial,card_position,mode,match_id,round_no) do update
    set deployed=card_legacy_rounds.deployed or excluded.deployed,
        combat_value=greatest(card_legacy_rounds.combat_value,excluded.combat_value),
        round_finisher=card_legacy_rounds.round_finisher or excluded.round_finisher,
        final_blow=card_legacy_rounds.final_blow or excluded.final_blow,
        combo_completed=card_legacy_rounds.combo_completed or excluded.combo_completed,
        comeback_win=card_legacy_rounds.comeback_win or excluded.comeback_win,
        abilities=array(select distinct x from unnest(card_legacy_rounds.abilities||excluded.abilities) x order by x);
   end loop;
  end loop;
 end loop;
end $$;
revoke all on function suits_collectibles_private.capture_duel(text,text,uuid[],jsonb,jsonb,jsonb,integer,timestamptz,timestamptz) from public,anon,authenticated;

create or replace function suits_collectibles_private.capture_tables(p_match text,p_state jsonb,p_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare p jsonb;r jsonb;rp jsonb;d record;chosen_card record;ev jsonb;raw integer;rank integer;rn integer;card_rank integer;last_rank integer;cards jsonb;abilities text[];won boolean;ko boolean;ambiguous boolean;deployed boolean;contribution integer;f text;uid uuid; target text;outcome text; comeback boolean;
begin
 if jsonb_typeof(p_state->'history')<>'array' then return;end if;
 for p in select value from jsonb_array_elements(p_state->'players') loop
  uid=(p->>'id')::uuid;f=p->>'faction';
  select f as faction into d;
  if f not in ('Diamonds','Verd','Afton Down') then continue;end if;
  for r in select value from jsonb_array_elements(p_state->'history') loop
   rn=(r->>'round')::integer;if rn not between 1 and 100 then continue;end if;
   select value into rp from jsonb_array_elements(r->'players') where value->>'id'=uid::text;
   cards=coalesce(rp->'cards','[]');if jsonb_typeof(cards)<>'array' then continue;end if;
   ambiguous=exists(select 1 from jsonb_array_elements(coalesce(r->'abilityEvents','[]')) e where e->>'round'=rn::text and e->>'kind' in ('infiltration','annex') and uid::text in (e->>'actor',e->>'target'));
   select e->>'to' into target from jsonb_array_elements(coalesce(r->'attacks','[]')) e where e->>'from'=uid::text and (e->>'damage')::integer>0 limit 1;
   won=target is not null;comeback=won and coalesce((rp->>'life')::integer,0)>0 and coalesce((rp->>'life')::integer,100)+coalesce((r->'damage'->>uid::text)::integer,0)<=3;ko=won and coalesce((r->'damage'->>target)::integer,0)>0 and exists(select 1 from jsonb_array_elements(r->'players') x where x->>'id'=target and x->>'life'='0') and (select count(*) from jsonb_array_elements(r->'attacks') x where x->>'to'=target and (x->>'damage')::integer>0)=1;
   last_rank=null;if not ambiguous and jsonb_array_length(cards)>0 then last_rank=suits_collectibles_private.legacy_rank((cards->>-1)::integer);end if;
   for card_rank in 2..14 loop
    abilities='{}';deployed=false;contribution=0;
    for ev in select value from jsonb_array_elements(cards) loop
     raw=ev::text::integer;rank=suits_collectibles_private.legacy_rank(raw);
     if not ambiguous and rank=card_rank and suits_collectibles_private.legacy_origin(raw,f)=f then
      deployed=true;
      -- Table results do not persist individual adjusted values.
      contribution=case when card_rank=14 then 11 when card_rank>=10 then 10 else card_rank end;
      if raw<=-1000000 and ((-raw::bigint-1000000)%4 & 2)=2 then abilities=array_append(abilities,'zombify');end if;
      if raw<=-1000000 and ((-raw::bigint-1000000)%4 & 1)=1 then abilities=array_append(abilities,'illegal-upgrade');end if;
     end if;
    end loop;
    for ev in select value from jsonb_array_elements(coalesce(r->'abilityEvents','[]')) where value->>'round'=rn::text and value->>'actor'=uid::text loop
     if card_rank=2 and ev->>'kind'='infiltration' then abilities=array_append(abilities,'infiltration');deployed=true;end if;
     if ev->>'kind'='fusion' and (ev->>'rank'=card_rank::text or ev->>'other'=card_rank::text) then abilities=array_append(abilities,'symbiosis');end if;
    end loop;
    if not deployed and cardinality(abilities)=0 then continue;end if;
    select * into chosen_card from suits_collectibles_private.legacy_card_slot(uid,'tables',p_match,d.faction,case when card_rank=14 then 1 else card_rank end,p_at);
    if not found then continue;end if;
    insert into suits_collectibles_private.card_legacy_rounds(faction,edition,serial,card_position,mode,match_id,round_no,deployed,combat_value,round_finisher,final_blow,combo_completed,comeback_win,abilities,outcome,recorded_at)
    values(d.faction,chosen_card.edition,chosen_card.serial,case when card_rank=14 then 1 else card_rank end,'tables',p_match,rn,deployed,contribution,coalesce(last_rank=card_rank and won,false),coalesce(last_rank=card_rank and ko,false),coalesce(last_rank=card_rank and rp->>'ability' in ('full-offensive','afton-straight-4','afton-straight-5'),false),coalesce(deployed and comeback,false),array(select distinct x from unnest(abilities) x order by x),outcome,p_at)
    on conflict do nothing;
   end loop;
  end loop;
 end loop;
end $$;
revoke all on function suits_collectibles_private.capture_tables(text,jsonb,timestamptz) from public,anon,authenticated;


create or replace function public.suits_card_legacy(p_faction text,p_edition smallint,p_serial integer,p_position smallint)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d record; result jsonb; stats jsonb; provenance jsonb; recent jsonb;
begin
 select * into d from public.suits_collectible_cards where faction=p_faction and edition=p_edition and serial=p_serial and card_position=p_position and owner_user_id=(select auth.uid());
 if not found or p_position is null or p_position not between 1 and d.card_count then raise exception 'Card unavailable' using errcode='42501';end if;
 with legacy as (
  select * from suits_collectibles_private.card_legacy_rounds where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position)
 ), groups as (select unnest(array['pvp','solo']) as grp),
 classified as (select *,case when mode in ('warfare','tables') then 'pvp' else 'solo' end grp from legacy),
 usage as (
  select grp,ability,count(distinct case when ability in ('zombify','illegal-upgrade') then mode||':'||match_id else mode||':'||match_id||':'||round_no end) as uses
  from classified cross join lateral unnest(abilities) ability group by grp,ability
 ), summary as (
  select g.grp,jsonb_build_object('deployments',count(c.match_id) filter(where c.deployed),'matches',count(distinct (c.mode,c.match_id)) filter(where c.deployed),
   'wins',count(distinct (c.mode,c.match_id)) filter(where c.deployed and c.outcome='win'),'losses',count(distinct (c.mode,c.match_id)) filter(where c.deployed and c.outcome='loss'),
   'draws',count(distinct (c.mode,c.match_id)) filter(where c.deployed and c.outcome='draw'),'combatValue',coalesce(sum(c.combat_value),0),
   'roundFinishers',count(*) filter(where c.round_finisher),'finalBlows',count(*) filter(where c.final_blow),'combosCompleted',count(*) filter(where c.combo_completed),'comebackWins',count(*) filter(where c.comeback_win),
   'abilities',coalesce((select jsonb_agg(jsonb_build_object('ability',u.ability,'uses',u.uses) order by u.uses desc,u.ability) from usage u where u.grp=g.grp),'[]')) as value
  from groups g left join classified c on c.grp=g.grp group by g.grp
 )
 select jsonb_object_agg(grp,value) into stats from summary;
 select coalesce(jsonb_agg(jsonb_build_object('owner',owner_name,'kind',event_kind,'at',recorded_at) order by sequence),'[]') into provenance
 from suits_collectibles_private.card_provenance where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position);
 select coalesce(jsonb_agg(to_jsonb(x) order by x.recorded_at desc),'[]') into recent from (
  select mode,round_no,recorded_at,round_finisher,final_blow,combo_completed,comeback_win,abilities from suits_collectibles_private.card_legacy_rounds
  where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position)
  and (round_finisher or final_blow or combo_completed or comeback_win or cardinality(abilities)>0) order by recorded_at desc,round_no desc limit 12
 ) x;
 select jsonb_build_object('stats',stats,'provenance',provenance,'milestones',recent,'currentOwner',(select screen_name from public.suits_accounts where user_id=d.owner_user_id),
 'knownDeployments',(select count(*) from (
 select mode,match_id,round_no from suits_collectibles_private.card_legacy_rounds where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position) and deployed
 union select mode,match_id,round_no from public.suits_collectible_card_events where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position)
 ) all_deployments),
 'observedDeployments',(select count(*) from (select distinct mode,match_id,round_no from public.suits_collectible_card_events where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position)) x),
 'observedRecent',(select coalesce(jsonb_agg(to_jsonb(x) order by x.recorded_at desc),'[]') from (select mode,round_no,recorded_at from public.suits_collectible_card_events where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position) order by recorded_at desc limit 12) x)) into result;
 return result;
end $$;
revoke all on function public.suits_card_legacy(text,smallint,integer,smallint) from public,anon,authenticated;
grant execute on function public.suits_card_legacy(text,smallint,integer,smallint) to authenticated;

-- Existing active online matches were created before editable card slots.
select suits_collectibles_private.snapshot_cards(p1,'warfare',id::text,state->'players'->0->>'faction','starter:'||(state->'players'->0->>'faction')) from public.suits_pvp_matches where status='active';
select suits_collectibles_private.snapshot_cards(p2,'warfare',id::text,state->'players'->1->>'faction','starter:'||(state->'players'->1->>'faction')) from public.suits_pvp_matches where status='active';
select suits_collectibles_private.snapshot_cards((p->>'id')::uuid,'tables',m.id::text,p->>'faction','starter:'||(p->>'faction')) from public.suits_table_matches m cross join lateral jsonb_array_elements(m.state->'players') p where m.status='active';
revoke all on function suits_collectibles_private.card_ownership_history() from public,anon,authenticated;
revoke all on function suits_collectibles_private.issue_individual_cards() from public,anon,authenticated;
revoke all on function suits_collectibles_private.validate_card_loadout() from public,anon,authenticated;
revoke all on function suits_collectibles_private.snapshot_cards(uuid,text,text,text,text) from public,anon,authenticated;
revoke all on function suits_collectibles_private.snapshot_online_cards() from public,anon,authenticated;
revoke all on function suits_collectibles_private.legacy_card_slot(uuid,text,text,text,integer,timestamptz) from public,anon,authenticated;
