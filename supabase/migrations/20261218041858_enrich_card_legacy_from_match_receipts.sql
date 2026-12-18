-- Enrich records from both the existing sanitized replay and the account's saved round log.
alter table suits_collectibles_private.card_legacy_rounds add column comeback_win boolean not null default false;
create or replace function suits_collectibles_private.capture_duel(p_match text,p_mode text,p_users uuid[],p_factions jsonb,p_rounds jsonb,p_events jsonb,p_winner integer,p_start timestamptz,p_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare d record; r jsonb; ev jsonb; raw integer; rank integer; a text; i integer; rn integer; cards jsonb; eventlist jsonb;
 seen integer[]; seen_abilities text[]; card_rank integer; abilities text[]; finisher integer; round_won boolean; ko boolean; ambiguous boolean; contains_card boolean; contribution integer; slotidx integer; cardval integer; combo boolean; comeback boolean;
begin
 if p_mode not in ('career','competitive','practice','warfare') or (p_winner is null or p_winner not in (-1,0,1)) or jsonb_typeof(p_rounds)<>'array' then return; end if;
 for i in 0..1 loop
  if p_users[i+1] is null then continue; end if;
  select * into d from public.suits_collectible_decks x where x.owner_user_id=p_users[i+1] and x.faction=p_factions->>i and x.edition=1 and x.card_count=13 and x.awarded_at<=p_start;
  if not found then continue; end if;
  -- The original collector must have owned the card during the match. Future transfers are not retroactive.
  if exists(select 1 from suits_collectibles_private.deck_provenance h where (h.faction,h.edition,h.serial)=(d.faction,d.edition,d.serial) and h.event_kind<>'issued' and h.recorded_at>p_start) then continue; end if;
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
    insert into suits_collectibles_private.card_legacy_rounds(faction,edition,serial,card_position,mode,match_id,round_no,deployed,combat_value,round_finisher,final_blow,combo_completed,comeback_win,abilities,outcome,recorded_at)
    values(d.faction,d.edition,d.serial,case when card_rank=14 then 1 else card_rank end,p_mode,p_match,rn,contains_card,contribution,coalesce(finisher=card_rank and round_won,false),coalesce(finisher=card_rank and ko,false),coalesce(finisher=card_rank and combo,false),coalesce(contains_card and comeback,false),array(select distinct x from unnest(abilities) x order by x),case when p_winner=i then 'win' when p_winner=-1 then 'draw' else 'loss' end,p_at)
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
declare p jsonb;r jsonb;rp jsonb;d record;ev jsonb;raw integer;rank integer;rn integer;card_rank integer;last_rank integer;cards jsonb;abilities text[];won boolean;ko boolean;ambiguous boolean;deployed boolean;contribution integer;f text;uid uuid; target text;outcome text; comeback boolean;
begin
 if jsonb_typeof(p_state->'history')<>'array' then return;end if;
 for p in select value from jsonb_array_elements(p_state->'players') loop
  uid=(p->>'id')::uuid;f=p->>'faction';
  select * into d from public.suits_collectible_decks x where x.owner_user_id=uid and x.faction=f and x.edition=1 and x.awarded_at<=p_at and x.card_count=13;
  if not found then continue;end if;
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
    insert into suits_collectibles_private.card_legacy_rounds(faction,edition,serial,card_position,mode,match_id,round_no,deployed,combat_value,round_finisher,final_blow,combo_completed,comeback_win,abilities,outcome,recorded_at)
    values(d.faction,d.edition,d.serial,case when card_rank=14 then 1 else card_rank end,'tables',p_match,rn,deployed,contribution,coalesce(last_rank=card_rank and won,false),coalesce(last_rank=card_rank and ko,false),coalesce(last_rank=card_rank and rp->>'ability' in ('full-offensive','afton-straight-4','afton-straight-5'),false),coalesce(deployed and comeback,false),array(select distinct x from unnest(abilities) x order by x),outcome,p_at)
    on conflict do nothing;
   end loop;
  end loop;
 end loop;
end $$;
revoke all on function suits_collectibles_private.capture_tables(text,jsonb,timestamptz) from public,anon,authenticated;


create or replace function suits_collectibles_private.collect_legacy() returns trigger language plpgsql security definer set search_path='' as $$
declare raw_rounds jsonb; replay record;
begin
 if tg_table_name='suits_pvp_matches' then
  if new.status='finished' and (tg_op='INSERT' or old.status is distinct from 'finished') then
   perform suits_collectibles_private.capture_duel(new.id::text,'warfare',array[new.p1,new.p2],jsonb_build_array(new.state->'players'->0->'faction',new.state->'players'->1->'faction'),new.state->'log',new.state->'trace'->'events',(new.state->>'winner')::integer,new.created_at,new.updated_at);
  end if;
 elsif tg_table_name='suits_table_matches' then
  if new.status='finished' and (tg_op='INSERT' or old.status is distinct from 'finished') then perform suits_collectibles_private.capture_tables(new.id::text,new.state,new.updated_at);end if;
 elsif tg_table_name='match_replays' then
  if tg_op='UPDATE' and new.receipt is not distinct from old.receipt then return new;end if;
  if new.receipt->>'mode' in ('career','competitive','practice') then
   select payload->'roundLog' into raw_rounds from public.suits_matches where user_id=new.user_id and match_id=new.match_id::text;
   perform suits_collectibles_private.capture_duel(new.match_id::text,new.receipt->>'mode',array[new.user_id,null::uuid],new.receipt->'factions',case when jsonb_typeof(raw_rounds)='array' and jsonb_array_length(raw_rounds)=jsonb_array_length(new.receipt->'rounds') then raw_rounds else new.receipt->'rounds' end,new.receipt->'events',(new.receipt->>'winner')::integer,coalesce((select started_at from suits_dev_private.solo_attempts where user_id=new.user_id and match_id=new.match_id),new.received_at-make_interval(secs=>coalesce((new.receipt->>'durationMs')::double precision,0)/1000)),new.received_at);
  end if;
 elsif tg_table_name='suits_matches' then
  if tg_op='UPDATE' and new.payload is not distinct from old.payload then return new;end if;
  -- Solo history arrives independently of the trace receipt. Use both when both exist.
  if jsonb_typeof(new.payload->'roundLog')='array' then
   select * into replay from suits_dev_private.match_replays where user_id=new.user_id and match_id::text=new.match_id;
   if found and replay.receipt->>'mode' in ('career','competitive','practice') and jsonb_array_length(new.payload->'roundLog')=jsonb_array_length(replay.receipt->'rounds') then
    perform suits_collectibles_private.capture_duel(new.match_id,replay.receipt->>'mode',array[new.user_id,null::uuid],replay.receipt->'factions',new.payload->'roundLog',replay.receipt->'events',(replay.receipt->>'winner')::integer,coalesce((select started_at from suits_dev_private.solo_attempts where user_id=new.user_id and match_id=replay.match_id),replay.received_at-make_interval(secs=>coalesce((replay.receipt->>'durationMs')::double precision,0)/1000)),replay.received_at);
   end if;
  end if;
 end if;
 return new;
exception when others then
 raise warning 'SUITS collector legacy capture failed for %: %',tg_table_name,sqlerrm;
 return new;
end $$;
revoke all on function suits_collectibles_private.collect_legacy() from public,anon,authenticated;
create trigger suits_collect_legacy_solo_rounds after insert or update of payload on public.suits_matches for each row execute function suits_collectibles_private.collect_legacy();
create or replace function public.suits_card_legacy(p_faction text,p_edition smallint,p_serial integer,p_position smallint)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d record; result jsonb; stats jsonb; provenance jsonb; recent jsonb;
begin
 select * into d from public.suits_collectible_decks where faction=p_faction and edition=p_edition and serial=p_serial and owner_user_id=(select auth.uid());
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
 from suits_collectibles_private.deck_provenance where (faction,edition,serial)=(p_faction,p_edition,p_serial);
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
