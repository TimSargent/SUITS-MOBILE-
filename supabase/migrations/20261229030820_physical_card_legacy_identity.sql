-- Physical card legacy v1: server-resolved immutable match slot, never a
-- client-provided permanent identifier. Older in-flight games use legacy rules.
create or replace function suits_collectibles_private.snapshot_cards(u uuid,m text,mid text,f text,loadout text default null)
returns void language plpgsql security definer set search_path='' as $$
declare data jsonb; sel jsonb; i integer; c record; wanted jsonb;
begin
 if u is null or f is null or f not in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline') then return; end if;
 if exists(select 1 from suits_collectibles_private.match_card_slots s where s.mode=m and s.match_id=mid and s.owner_user_id=u) then return; end if;
 select l.data into data from public.suits_deck_loadouts l where l.user_id=u;
 select value->'cardSelections' into sel from jsonb_array_elements(coalesce(data->'decks','[]')) where value->>'id'=coalesce(loadout,data->>'active') and value->>'faction'=f limit 1;
 for i in 1..13 loop
  wanted=sel->i::text;
  select x.edition,x.serial into c from public.suits_collectible_cards x where x.owner_user_id=u and x.faction=f and x.card_position=i and (wanted is null or x.card_id=wanted#>>'{}') order by x.edition,x.serial limit 1;
  insert into suits_collectibles_private.match_card_slots values(m,mid,u,f,i,c.edition,c.serial) on conflict do nothing;
 end loop;
end $$;
revoke all on function suits_collectibles_private.snapshot_cards(uuid,text,text,text,text) from public,anon,authenticated;

create or replace function suits_collectibles_private.snapshot_online_cards() returns trigger language plpgsql security definer set search_path='' as $$
declare p jsonb; idx integer; challenger_deck text;
begin
 if new.status<>'active' then return new;end if;
 if tg_table_name='suits_pvp_matches' then
  if tg_op='UPDATE' and old.status='pending' then challenger_deck=old.state->>'deckId';end if;
  perform suits_collectibles_private.snapshot_cards(new.p1,'warfare',new.id::text,new.state->'players'->0->>'faction',coalesce(new.state->'cardLoadoutIds'->>0,challenger_deck));
  perform suits_collectibles_private.snapshot_cards(new.p2,'warfare',new.id::text,new.state->'players'->1->>'faction',new.state->'cardLoadoutIds'->>1);
 else
  for p,idx in select value,(n-1)::integer from jsonb_array_elements(new.state->'players') with ordinality t(value,n) loop
   perform suits_collectibles_private.snapshot_cards((p->>'id')::uuid,'tables',new.id::text,p->>'faction',new.state->'cardLoadoutIds'->>idx);
  end loop;
 end if;
 return new;
end $$;
revoke all on function suits_collectibles_private.snapshot_online_cards() from public,anon,authenticated;

create function suits_collectibles_private.physical_rank_matches(f text,pos integer,rank integer)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(pos between 1 and 13 and case
 when f='Alien Collective' then rank=case when pos<=7 then 106 when pos<=12 then 108 else 103 end
 when f='Crystalline' then rank between (case when pos<=6 then 470 when pos<=11 then 480 when pos=12 then 500 else 520 end) and (case when pos<=6 then 473 when pos<=11 then 483 when pos=12 then 503 else 523 end)
 when f in ('Diamonds','Verd','Afton Down','Boffin') then rank=case when pos=1 then 14 else pos end
 else false end,false)
$$;
revoke all on function suits_collectibles_private.physical_rank_matches(text,integer,integer) from public,anon,authenticated;

-- Private reconciliation log: duplicates, malformed evidence, or unmapped
-- snapshot slots are automatically flagged. No player can read or write it.
create table suits_collectibles_private.physical_legacy_audit(
 mode text not null, match_id text not null, reported integer not null default 0,
 mapped integer not null default 0, unresolved integer not null default 0,
 duplicates integer not null default 0, checked_at timestamptz not null default now(),
 primary key(mode,match_id)
);
alter table suits_collectibles_private.physical_legacy_audit enable row level security;
revoke all on table suits_collectibles_private.physical_legacy_audit from public,anon,authenticated;

create function suits_collectibles_private.capture_physical_rounds(p_mode text,p_match text,p_users uuid[],p_factions jsonb,p_rounds jsonb,p_winner integer,p_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare r jsonb; e jsonb; s record; seat integer; pos integer; rn integer; rank integer; f text; uid uuid;
 report_count integer:=0; mapped_count integer:=0; unresolved_count integer:=0; duplicate_count integer:=0;
 seen text[]; seen_rounds integer[]:='{}'; k text; base integer; is_deployed boolean; ability_list text[];
begin
 if p_mode not in ('career','competitive','practice','warfare','tables') or p_winner is null or p_winner < -1 or p_winner>=cardinality(p_users) or jsonb_typeof(p_rounds) is distinct from 'array' then return;end if;
 for r in select value from jsonb_array_elements(p_rounds) loop
  if coalesce(r->>'round','') !~ '^[0-9]{1,2}$' or jsonb_typeof(r->'physicalLegacy') is distinct from 'array' then unresolved_count:=unresolved_count+1;continue;end if;
  rn:=(r->>'round')::integer;if rn not between 1 and 100 then unresolved_count:=unresolved_count+1;continue;end if;
  if rn=any(seen_rounds) then duplicate_count:=duplicate_count+1;continue;end if;
  seen_rounds:=array_append(seen_rounds,rn);seen:='{}';
  for e in select value from jsonb_array_elements(r->'physicalLegacy') loop
   if coalesce(e->>'seat','') !~ '^[0-4]$' then unresolved_count:=unresolved_count+1;continue;end if;
   seat:=(e->>'seat')::integer;if seat>=cardinality(p_users) then unresolved_count:=unresolved_count+1;continue;end if;uid:=p_users[seat+1];f:=p_factions->>seat;
   -- The other seat of Solo is AI. Never write a player's client receipt to
   -- another player's card. Non-collectible AI/tutorial factions are excluded.
   if uid is null then continue;end if;
   report_count:=report_count+1;
   if coalesce(e->>'position','') !~ '^[0-9]{1,2}$' or coalesce(e->>'rank','') !~ '^[0-9]{1,3}$' then unresolved_count:=unresolved_count+1;continue;end if;
   pos:=(e->>'position')::integer;rank:=(e->>'rank')::integer;
   if e->>'faction' is distinct from f or not suits_collectibles_private.physical_rank_matches(f,pos,rank) then unresolved_count:=unresolved_count+1;continue;end if;
   k:=seat::text||':'||pos::text;
   if k=any(seen) then duplicate_count:=duplicate_count+1;continue;end if;
   seen:=array_append(seen,k);
   select ms.edition,ms.serial into s from suits_collectibles_private.match_card_slots ms
    where ms.mode=p_mode and ms.match_id=p_match and ms.owner_user_id=uid and ms.faction=f and ms.card_position=pos and ms.serial is not null;
   if not found then unresolved_count:=unresolved_count+1;continue;end if;
   mapped_count:=mapped_count+1;
   is_deployed:=coalesce(e->>'deployed'='true',false);
   base:=case when f='Alien Collective' then rank-100 when f='Crystalline' then (rank-400)/10 when rank=14 then 11 else least(rank,10) end;
   if not is_deployed or e->>'combatValue' is distinct from base::text then base:=0;end if;
   select coalesce(array_agg(distinct a order by a),'{}') into ability_list from jsonb_array_elements_text(case when jsonb_typeof(e->'abilities')='array' then e->'abilities' else '[]'::jsonb end) a
    where a in ('infiltration','zombify','illegal-upgrade','symbiosis','mutation','overclock','undying-roots','advanced','recall','retreat','synaptic-network');
   if not is_deployed and cardinality(ability_list)=0 then continue;end if;
   insert into suits_collectibles_private.card_legacy_rounds(faction,edition,serial,card_position,mode,match_id,round_no,deployed,combat_value,round_finisher,final_blow,combo_completed,comeback_win,abilities,outcome,recorded_at)
   values(f,s.edition,s.serial,pos,p_mode,p_match,rn,is_deployed,base,
    is_deployed and coalesce(e->>'roundFinisher'='true',false),
    is_deployed and coalesce(e->>'roundFinisher'='true',false) and coalesce(e->>'finalBlow'='true',false),
    is_deployed and coalesce(e->>'roundFinisher'='true',false) and coalesce(e->>'comboCompleted'='true',false),
    is_deployed and coalesce(e->>'comebackWin'='true',false),ability_list,
    case when seat=p_winner then 'win' when p_winner=-1 then 'draw' else 'loss' end,p_at)
   on conflict(faction,edition,serial,card_position,mode,match_id,round_no) do update
    set deployed=card_legacy_rounds.deployed or excluded.deployed,combat_value=greatest(card_legacy_rounds.combat_value,excluded.combat_value),
    round_finisher=card_legacy_rounds.round_finisher or excluded.round_finisher,final_blow=card_legacy_rounds.final_blow or excluded.final_blow,
    combo_completed=card_legacy_rounds.combo_completed or excluded.combo_completed,comeback_win=card_legacy_rounds.comeback_win or excluded.comeback_win,
    abilities=array(select distinct x from unnest(card_legacy_rounds.abilities||excluded.abilities) x order by x);
  end loop;
 end loop;
 insert into suits_collectibles_private.physical_legacy_audit(mode,match_id,reported,mapped,unresolved,duplicates)
 values(p_mode,p_match,report_count,mapped_count,unresolved_count,duplicate_count)
 on conflict(mode,match_id) do update set reported=excluded.reported,mapped=excluded.mapped,unresolved=excluded.unresolved,duplicates=excluded.duplicates,checked_at=now();
end $$;
revoke all on function suits_collectibles_private.capture_physical_rounds(text,text,uuid[],jsonb,jsonb,integer,timestamptz) from public,anon,authenticated;

create or replace function suits_collectibles_private.collect_legacy() returns trigger language plpgsql security definer set search_path='' as $$
declare raw_rounds jsonb; replay record; users uuid[]; fs jsonb; winner integer;
begin
 if tg_table_name='suits_pvp_matches' then
  if new.status='finished' and (tg_op='INSERT' or old.status is distinct from 'finished') then
   if new.state->'cfg'->>'physicalIdentity'='1' then
    perform suits_collectibles_private.capture_physical_rounds('warfare',new.id::text,array[new.p1,new.p2],jsonb_build_array(new.state->'players'->0->'faction',new.state->'players'->1->'faction'),new.state->'log',(new.state->>'winner')::integer,new.updated_at);
   else
    perform suits_collectibles_private.capture_duel(new.id::text,'warfare',array[new.p1,new.p2],jsonb_build_array(new.state->'players'->0->'faction',new.state->'players'->1->'faction'),new.state->'log',new.state->'trace'->'events',(new.state->>'winner')::integer,new.created_at,new.updated_at);
   end if;
  end if;
 elsif tg_table_name='suits_table_matches' then
  if new.status='finished' and (tg_op='INSERT' or old.status is distinct from 'finished') then
   if new.state->>'physicalIdentity'='1' then
    select array_agg((p->>'id')::uuid order by n),jsonb_agg(p->'faction' order by n) into users,fs from jsonb_array_elements(new.state->'players') with ordinality t(p,n);
    winner:=case when new.state->>'draw'='true' then -1 else array_position(users,(new.state->>'winner')::uuid)-1 end;
    perform suits_collectibles_private.capture_physical_rounds('tables',new.id::text,users,fs,new.state->'history',winner,new.updated_at);
   else perform suits_collectibles_private.capture_tables(new.id::text,new.state,new.updated_at);end if;
  end if;
 elsif tg_table_name='match_replays' then
  if tg_op='UPDATE' and new.receipt is not distinct from old.receipt then return new;end if;
  if new.receipt->>'mode' in ('career','competitive','practice') then
   if new.receipt->>'physicalIdentity'='1' then
    perform suits_collectibles_private.capture_physical_rounds(new.receipt->>'mode',new.match_id::text,array[new.user_id,null::uuid],new.receipt->'factions',new.receipt->'rounds',(new.receipt->>'winner')::integer,new.received_at);
   else
    select payload->'roundLog' into raw_rounds from public.suits_matches where user_id=new.user_id and match_id=new.match_id::text;
    perform suits_collectibles_private.capture_duel(new.match_id::text,new.receipt->>'mode',array[new.user_id,null::uuid],new.receipt->'factions',case when jsonb_typeof(raw_rounds)='array' and jsonb_array_length(raw_rounds)=jsonb_array_length(new.receipt->'rounds') then raw_rounds else new.receipt->'rounds' end,new.receipt->'events',(new.receipt->>'winner')::integer,coalesce((select started_at from suits_dev_private.solo_attempts where user_id=new.user_id and match_id=new.match_id),new.received_at-make_interval(secs=>coalesce((new.receipt->>'durationMs')::double precision,0)/1000)),new.received_at);
   end if;
  end if;
 elsif tg_table_name='suits_matches' then
  if tg_op='UPDATE' and new.payload is not distinct from old.payload then return new;end if;
  if jsonb_typeof(new.payload->'roundLog')='array' then
   select * into replay from suits_dev_private.match_replays where user_id=new.user_id and match_id::text=new.match_id;
   if found and replay.receipt->>'mode' in ('career','competitive','practice') and jsonb_array_length(new.payload->'roundLog')=jsonb_array_length(replay.receipt->'rounds') then
    if replay.receipt->>'physicalIdentity'='1' then
     perform suits_collectibles_private.capture_physical_rounds(replay.receipt->>'mode',new.match_id,array[new.user_id,null::uuid],replay.receipt->'factions',replay.receipt->'rounds',(replay.receipt->>'winner')::integer,replay.received_at);
    else
     perform suits_collectibles_private.capture_duel(new.match_id,replay.receipt->>'mode',array[new.user_id,null::uuid],replay.receipt->'factions',new.payload->'roundLog',replay.receipt->'events',(replay.receipt->>'winner')::integer,coalesce((select started_at from suits_dev_private.solo_attempts where user_id=new.user_id and match_id=replay.match_id),replay.received_at-make_interval(secs=>coalesce((replay.receipt->>'durationMs')::double precision,0)/1000)),replay.received_at);
    end if;
   end if;
  end if;
 end if;
 return new;
exception when others then
 raise warning 'SUITS collector legacy capture failed for %: %',tg_table_name,sqlerrm;
 return new;
end $$;
revoke all on function suits_collectibles_private.collect_legacy() from public,anon,authenticated;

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
  physical_index integer; physical_seat integer; physical_pos integer; seat_id uuid; owner_faction text; swap jsonb; ambiguous boolean; appearance jsonb;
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
      -- Versioned tokens identify an exact original roster seat and inventory slot.
      -- Only revealed field slots can be queried by a match participant.
      if (st->'cfg'->>'physicalIdentity'='1' or st->>'physicalIdentity'='1') and raw<=-33000000 then
        physical_index:=((-raw::bigint-1000000)/32000)::integer-1000;
        physical_seat:=physical_index/16;physical_pos:=physical_index%16;
        rank:=(((-raw::bigint-1000000)%32000)/32)::integer;
        if physical_index<0 or physical_seat>=jsonb_array_length(roster) then continue;end if;
        owner_seat:=roster->physical_seat;owner_id:=(owner_seat->>'id')::uuid;owner_faction:=owner_seat->>'faction';
        if suits_collectibles_private.legacy_origin(raw,owner_faction) is distinct from owner_faction or not suits_collectibles_private.physical_rank_matches(owner_faction,physical_pos,rank) then continue;end if;
        select jsonb_build_object('faction',c.faction,'edition',c.edition,'serial',c.serial,
          'card_position',c.card_position,'card_count',c.card_count,'owner_user_id',s.owner_user_id,
          'foil_positions',c.foil_positions,'art_variant',c.art_variant,'card_id',c.card_id)
          into appearance from suits_collectibles_private.match_card_slots s
          join public.suits_collectible_cards c using(faction,edition,serial,card_position)
          where s.mode=p_mode and s.match_id=p_match_id::text and s.owner_user_id=owner_id and s.faction=owner_faction and s.card_position=physical_pos;
        if found then result:=result||jsonb_build_array(jsonb_build_object('seat',seat_id,'slot',pos,'rank',raw,'appearance',appearance));end if;
        continue;
      end if;
      rank:=case when raw in (103,106,108) then raw else suits_collectibles_private.legacy_rank(raw) end;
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
        and s.faction=owner_faction and s.card_position=case when rank=14 then 1 when rank=103 and owner_faction='Alien Collective' then 13 else rank end;
      if found then result:=result||jsonb_build_array(jsonb_build_object(
        'seat',seat_id,'slot',pos,'rank',raw,'appearance',appearance)); end if;
    end loop;
  end loop;
  return jsonb_build_object('version',ver,'round',(st->>'round')::integer,'slots',result);
end $function$;
revoke all on function suits_appearance_private.revealed_cards(text,uuid) from public,anon,authenticated;

-- Keep in-progress/client-observed lifetime deployments distinct from settled
-- server statistics, but accept all serialized factions with exact match slots.
alter table public.suits_collectible_card_events
 drop constraint suits_collectible_card_events_faction_check,
 add constraint suits_collectible_card_events_faction_check
 check (faction in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'));
create or replace function public.suits_card_observation_allowed(p_faction text,p_edition smallint,p_serial integer,p_position smallint,p_mode text,p_match text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
  exists(select 1 from suits_collectibles_private.match_card_slots s where s.owner_user_id=auth.uid() and s.mode=p_mode and s.match_id=p_match and (s.faction,s.edition,s.serial,s.card_position)=(p_faction,p_edition,p_serial,p_position))
  or (p_faction in ('Diamonds','Verd','Afton Down','Boffin') and not exists(select 1 from suits_collectibles_private.match_card_slots s where s.owner_user_id=auth.uid() and s.mode=p_mode and s.match_id=p_match)
   and exists(select 1 from public.suits_collectible_cards c where c.owner_user_id=auth.uid() and (c.faction,c.edition,c.serial,c.card_position)=(p_faction,p_edition,p_serial,p_position)))
 )
$$;
revoke all on function public.suits_card_observation_allowed(text,smallint,integer,smallint,text,text) from public,anon,authenticated;
grant execute on function public.suits_card_observation_allowed(text,smallint,integer,smallint,text,text) to authenticated;
