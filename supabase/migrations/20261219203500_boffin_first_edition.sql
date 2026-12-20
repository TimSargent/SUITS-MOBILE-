-- Boffin receives a permanent per-account First Edition series. Existing decks,
-- transfers, combat values and foil entitlements remain untouched.
lock table public.suits_collectible_decks in share row exclusive mode;
alter table public.suits_collectible_card_events
 drop constraint suits_collectible_card_events_faction_check,
 add constraint suits_collectible_card_events_faction_check
 check (faction in ('Diamonds','Verd','Afton Down','Boffin'));
alter table public.suits_collectible_decks
 drop constraint suits_collectible_decks_foil_positions_check,
 add constraint suits_collectible_decks_foil_positions_check check (
  foil_positions <@ array[1,11,12,13]::smallint[]
  and array_position(foil_positions,null) is null
  and (cardinality(foil_positions)=0)=(foil_awarded_at is null)
  and (cardinality(foil_positions)=0 or faction in ('Diamonds','Verd','Boffin'))
 );
create function suits_collectibles_private.award_boffin_from_diamond()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.faction='Diamonds' and new.edition=1 and new.owner_user_id is not null and new.card_count=13 then
  insert into public.suits_collectible_decks
   (faction,edition,serial,owner_user_id,card_count,original_signup_at)
  values ('Boffin',1,new.serial,new.owner_user_id,13,new.original_signup_at)
  on conflict (owner_user_id,faction,edition) do nothing;
 end if;
 return new;
end $$;
revoke all on function suits_collectibles_private.award_boffin_from_diamond() from public,anon,authenticated;
create trigger suits_award_boffin_on_diamond
after insert on public.suits_collectible_decks
for each row when (new.faction='Diamonds' and new.edition=1)
execute function suits_collectibles_private.award_boffin_from_diamond();

-- The existing individual-card issuance and provenance triggers fire on each
-- inserted deck. No client minting, no foil grants, no replacement of trades.
insert into public.suits_collectible_decks
 (faction,edition,serial,owner_user_id,card_count,original_signup_at)
select 'Boffin',1,d.serial,d.owner_user_id,13,d.original_signup_at
from public.suits_collectible_decks d join auth.users u on u.id=d.owner_user_id
where d.faction='Diamonds' and d.edition=1 and d.card_count=13
 and u.email_confirmed_at is not null and u.is_anonymous is not true
order by d.serial
on conflict (owner_user_id,faction,edition) do nothing;

-- Extend current server-owned match snapshot and legacy functions to Boffin.
-- The existing generated card_id expression already emits BOFFIN.
create or replace function suits_collectibles_private.snapshot_cards(u uuid,m text,mid text,f text,loadout text default null) returns void language plpgsql security definer set search_path='' as $$
declare data jsonb; sel jsonb; i integer; c record; wanted jsonb;
begin
 if u is null or f is null or f not in ('Diamonds','Verd','Afton Down','Boffin') then return;end if;
 if exists(select 1 from suits_collectibles_private.match_card_slots s where s.mode=m and s.match_id=mid and s.owner_user_id=u) then return;end if;
 select l.data into data from public.suits_deck_loadouts l where l.user_id=u;
 select value->'cardSelections' into sel from jsonb_array_elements(coalesce(data->'decks','[]')) where value->>'id'=coalesce(loadout,data->>'active') and value->>'faction'=f limit 1;
 for i in 1..13 loop
  wanted=sel->i::text;
  select x.edition,x.serial into c from public.suits_collectible_cards x where x.owner_user_id=u and x.faction=f and x.card_position=i and (wanted is null or x.card_id=wanted#>>'{}') order by x.edition,x.serial limit 1;
  insert into suits_collectibles_private.match_card_slots values(m,mid,u,f,i,c.edition,c.serial) on conflict do nothing;
 end loop;
end $$;

create or replace function suits_collectibles_private.capture_duel(p_match text,p_mode text,p_users uuid[],p_factions jsonb,p_rounds jsonb,p_events jsonb,p_winner integer,p_start timestamptz,p_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare d record; chosen_card record; r jsonb; ev jsonb; raw integer; rank integer; a text; i integer; rn integer; cards jsonb; eventlist jsonb;
 seen integer[]; seen_abilities text[]; card_rank integer; abilities text[]; finisher integer; round_won boolean; ko boolean; ambiguous boolean; contains_card boolean; contribution integer; slotidx integer; cardval integer; combo boolean; comeback boolean;
begin
 if p_mode not in ('career','competitive','practice','warfare') or (p_winner is null or p_winner not in (-1,0,1)) or jsonb_typeof(p_rounds)<>'array' then return; end if;
 for i in 0..1 loop
  if p_users[i+1] is null then continue; end if;
  select p_factions->>i as faction into d;
  if d.faction not in ('Diamonds','Verd','Afton Down','Boffin') then continue;end if;
  if d.faction='Boffin' and not exists(select 1 from suits_collectibles_private.match_card_slots s where s.owner_user_id=p_users[i+1] and s.mode=p_mode and s.match_id=p_match and s.faction='Boffin') then continue;end if;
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

create or replace function suits_collectibles_private.capture_tables(p_match text,p_state jsonb,p_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare p jsonb;r jsonb;rp jsonb;d record;chosen_card record;ev jsonb;raw integer;rank integer;rn integer;card_rank integer;last_rank integer;cards jsonb;abilities text[];won boolean;ko boolean;ambiguous boolean;deployed boolean;contribution integer;f text;uid uuid; target text;outcome text; comeback boolean;
begin
 if jsonb_typeof(p_state->'history')<>'array' then return;end if;
 for p in select value from jsonb_array_elements(p_state->'players') loop
  uid=(p->>'id')::uuid;f=p->>'faction';
  select f as faction into d;
  if f not in ('Diamonds','Verd','Afton Down','Boffin') then continue;end if;
  if f='Boffin' and not exists(select 1 from suits_collectibles_private.match_card_slots s where s.owner_user_id=uid and s.mode='tables' and s.match_id=p_match and s.faction='Boffin') then continue;end if;
  outcome=case when p_state->>'winner'=uid::text then 'win' when p_state->>'draw'='true' then 'draw' else 'loss' end;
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
