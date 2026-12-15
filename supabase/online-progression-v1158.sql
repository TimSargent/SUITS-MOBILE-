
create schema if not exists suits_rewards_private;
revoke all on schema suits_rewards_private from public,anon,authenticated;
create table if not exists public.suits_online_rewards(
 user_id uuid not null references auth.users(id) on delete cascade,
 match_id uuid not null,
 mode text not null check(mode in ('warfare','tables')),
 played_at timestamptz not null,
 faction text not null,
 xp integer not null check(xp between 1 and 100000),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 primary key(user_id,mode,match_id)
);
alter table public.suits_online_rewards enable row level security;
revoke all on public.suits_online_rewards from public,anon,authenticated;
grant select on public.suits_online_rewards to authenticated;
grant select,insert on public.suits_online_rewards to service_role;
create policy "Players read only their own online rewards" on public.suits_online_rewards for select to authenticated using ((select auth.uid())=user_id);
create index if not exists suits_online_rewards_recent on public.suits_online_rewards(user_id,played_at desc);

-- Numeric fields in legacy client profiles are not assumed to be present.
create or replace function suits_rewards_private.number_or_zero(v text) returns bigint
language sql immutable set search_path='' as $$
 select case when v ~ '^[0-9]{1,12}$' then v::bigint else 0 end
$$;
create or replace function suits_rewards_private.reconcile_online_xp() returns trigger
language plpgsql security definer set search_path='' as $$
declare total bigint; applied bigint; delta bigint; f record; a jsonb; p jsonb; marker jsonb;
begin
 select coalesce(sum(xp),0) into total from public.suits_online_rewards where user_id=new.user_id;
 applied:=least(total,suits_rewards_private.number_or_zero(new.snapshot->>'onlineXpApplied'));
 delta:=total-applied;
 if delta>0 then
  new.snapshot:=jsonb_set(new.snapshot,'{xp}',to_jsonb(suits_rewards_private.number_or_zero(new.snapshot->>'xp')+delta),true);
  new.snapshot:=jsonb_set(new.snapshot,'{spendable}',to_jsonb(suits_rewards_private.number_or_zero(new.snapshot->>'spendable')+delta),true);
 end if;
 new.snapshot:=jsonb_set(new.snapshot,'{onlineXpApplied}',to_jsonb(total),true);
 p:=coalesce(new.snapshot->'factions','{}'::jsonb);
 marker:=coalesce(new.snapshot->'onlineFactionXpApplied','{}'::jsonb);
 if jsonb_typeof(p)<>'object' then p:='{}'::jsonb; end if;
 if jsonb_typeof(marker)<>'object' then marker:='{}'::jsonb; end if;
 for f in select faction, sum(xp) as total_xp from public.suits_online_rewards where user_id=new.user_id group by faction loop
  delta:=f.total_xp-least(f.total_xp,suits_rewards_private.number_or_zero(marker->>f.faction));
  if delta>0 then
   a:=coalesce(p->f.faction,'{"xp":0,"wins":0,"losses":0,"draws":0}'::jsonb);
   if jsonb_typeof(a)<>'object' then a:='{"xp":0,"wins":0,"losses":0,"draws":0}'::jsonb; end if;
   a:=jsonb_set(a,'{xp}',to_jsonb(suits_rewards_private.number_or_zero(a->>'xp')+delta),true);
   p:=jsonb_set(p,array[f.faction],a,true);
  end if;
  marker:=jsonb_set(marker,array[f.faction],to_jsonb(f.total_xp),true);
 end loop;
 new.snapshot:=jsonb_set(jsonb_set(new.snapshot,'{factions}',p,true),'{onlineFactionXpApplied}',marker,true);
 return new;
end $$;
revoke all on function suits_rewards_private.reconcile_online_xp() from public,anon,authenticated;
create trigger suits_reconcile_online_xp before insert or update on public.suits_profiles for each row execute function suits_rewards_private.reconcile_online_xp();

-- Shared online rate: 3x standard performance; OP remains 2.5x in solo.
-- Identical completion, round streaks, win bonuses and applicable combat bonuses.
create or replace function suits_rewards_private.online_xp(rec jsonb, previous_streak integer default 0) returns integer
language plpgsql immutable set search_path='' as $$
declare performance integer:=50; run integer:=0; rr jsonb; own integer; enemy integer; win boolean:=rec->>'outcome'='win'; n integer:=jsonb_array_length(rec->'roundLog'); hp integer:=(rec->'hp'->>0)::int; other integer:=(rec->'hp'->>1)::int; total integer; sweep boolean:=true; untouched boolean:=true; resurrection boolean:=false; comeback boolean:=false; idx integer:=0;
begin
 if n=0 then return 0; end if;
 if win then performance:=performance+75; elsif rec->>'outcome'='draw' then performance:=performance+25; end if;
 for rr in select value from jsonb_array_elements(rec->'roundLog') loop
  idx:=idx+1; own:=(rr->'scores'->>0)::int;enemy:=(rr->'scores'->>1)::int;
  if own>enemy then run:=run+1;performance:=performance+10*run; elsif own=enemy then run:=0;performance:=performance+5; sweep:=false; else run:=0;sweep:=false;end if;
  untouched:=untouched and coalesce((rr->'damage'->>0)::int,0)=0;
  if idx<n then resurrection:=resurrection or coalesce((rr->'life'->>0)::int,15)<=3;comeback:=comeback or coalesce((rr->'life'->>1)::int,0)-coalesce((rr->'life'->>0)::int,0)>=8;end if;
 end loop;
 if win then
  if rec->>'mode'='warfare' and other=0 then performance:=performance+25+case n when 1 then 150 when 2 then 100 when 3 then 50 else 0 end;end if;
  if hp=1 then performance:=performance+100;elsif hp<=3 then performance:=performance+50;end if;
  if hp-other<=3 then performance:=performance+40;end if;
  if untouched then performance:=performance+100;end if;
  if resurrection then performance:=performance+75;end if;
  if comeback then performance:=performance+75;end if;
  if sweep then performance:=performance+50;end if;
 end if;
 total:=performance*3+case when win then 125 else 0 end;
 if win then total:=round(total*(1+least(5,greatest(0,previous_streak))*.1));end if;
 return total;
end $$;
revoke all on function suits_rewards_private.online_xp(jsonb,integer) from public,anon,authenticated;

-- Capture durable manual Table participation before rolling receipts age out.
-- Persist only player IDs, never secret hands or target data in the reward ledger.
create or replace function suits_rewards_private.track_table_activity() returns trigger
language plpgsql set search_path='' as $$
declare actors jsonb;
begin
 select coalesce(jsonb_agg(distinct id),'[]'::jsonb) into actors from (
  select value #>> '{}' as id from jsonb_array_elements(coalesce(old.state->'rewardActive','[]'::jsonb))
  union select value->>'actor' from jsonb_array_elements(coalesce(old.state->'receipts','[]'::jsonb))
  union select value->>'actor' from jsonb_array_elements(coalesce(new.state->'receipts','[]'::jsonb))
 ) x where id is not null;
 new.state:=jsonb_set(new.state,'{rewardActive}',actors,true);
 return new;
end $$;
revoke all on function suits_rewards_private.track_table_activity() from public,anon,authenticated;
create trigger suits_track_table_reward_activity before update on public.suits_table_matches for each row execute function suits_rewards_private.track_table_activity();

create or replace function suits_rewards_private.settle_online_match() returns trigger
language plpgsql security definer set search_path='' as $$
declare s jsonb:=new.state; mode text; player jsonb; other_player jsonb; rr jsonb; normalized jsonb; logs jsonb; rec jsonb; uid uuid; oid text; idx integer; other_idx integer; player_id text; target_id text; player_faction text; opponent_faction text; result text; score integer; target_score integer; own_hp integer; enemy_hp integer; hit integer; dealt integer; cp_uses integer; round_count integer; prior record; previous_streak integer; xp integer; custom boolean;
begin
 if new.status<>'finished' or old.status='finished' then return new; end if;
 if tg_table_name='suits_pvp_matches' then
  mode:='warfare';
  if coalesce(s->>'endReason','') in ('forfeit','inactivity','timeout','abandoned') or coalesce((s->'cfg'->>'life')::int,0)<>15 or coalesce((s->'cfg'->>'rounds')::int,0)<>5 or jsonb_array_length(coalesce(s->'log','[]'::jsonb))=0 or s->>'winner' is null then return new;end if;
  -- Stable lock order for simultaneous matches sharing a player.
  for uid,idx in select x.u,x.i from (values(new.p1,0),(new.p2,1)) x(u,i) order by x.u loop
   perform 1 from public.suits_profiles where user_id=uid for update;
   other_idx:=1-idx; player:=s->'players'->idx; other_player:=s->'players'->other_idx;
   player_faction:=player->>'faction';opponent_faction:=other_player->>'faction';
   result:=case when (s->>'winner')::int=idx then 'win' when (s->>'winner')::int=-1 then 'draw' else 'loss' end;
   logs:='[]'::jsonb;cp_uses:=0;
   for rr in select value from jsonb_array_elements(s->'log') loop
    normalized:=jsonb_build_object('scores',jsonb_build_array(rr->'scores'->idx,rr->'scores'->other_idx),'damage',jsonb_build_array(rr->'damage'->idx,rr->'damage'->other_idx),'life',jsonb_build_array(rr->'life'->idx,rr->'life'->other_idx),'round',rr->'round');
    logs:=logs||jsonb_build_array(normalized);
    if rr->'abilities'->>idx is not null then cp_uses:=cp_uses+1;end if;
   end loop;
   custom:=coalesce((s->'rewardCustomDeck'->>idx)::boolean,false);
   rec:=jsonb_build_object('id','warfare:'||new.id,'mode',mode,'date',to_char(new.updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'faction',player_faction,'opponent',opponent_faction,'outcome',result,'startingHp',15,'hp',jsonb_build_array(player->'life',other_player->'life'),'roundLog',logs,'cpUses',cp_uses,'customDeck',custom);
   previous_streak:=0;
   for prior in select payload from public.suits_online_rewards where user_id=uid order by played_at desc,match_id desc limit 5 loop if prior.payload->>'outcome'<>'win' then exit;end if;previous_streak:=previous_streak+1;end loop;
   xp:=suits_rewards_private.online_xp(rec,previous_streak);
   if xp>0 then
    rec:=rec||jsonb_build_object('xp',xp);
    insert into public.suits_online_rewards(user_id,match_id,mode,played_at,faction,xp,payload) values(uid,new.id,mode,new.updated_at,player_faction,xp,rec) on conflict do nothing;
    update public.suits_profiles set snapshot=snapshot where user_id=uid;
   end if;
  end loop;
 else
  mode:='tables';
  if coalesce((s->>'startingHp')::int,0)<>15 or jsonb_array_length(coalesce(s->'history','[]'::jsonb))=0 then return new;end if;
  for player in select value from jsonb_array_elements(s->'players') order by value->>'id' loop
   player_id:=player->>'id';uid:=player_id::uuid;
   if not coalesce(s->'rewardActive','[]'::jsonb) ? player_id then continue;end if;
   perform 1 from public.suits_profiles where user_id=uid for update;
   player_faction:=player->>'faction';opponent_faction:=null;
   result:=case when s->>'winner'=player_id then 'win' when coalesce((s->>'draw')::boolean,false) then 'draw' else 'loss' end;
   logs:='[]'::jsonb;cp_uses:=0;own_hp:=coalesce((player->>'life')::int,0);
   select coalesce(max((value->>'life')::int),0) into enemy_hp from jsonb_array_elements(s->'players') where value->>'id'<>player_id;
   for rr in select value from jsonb_array_elements(s->'history') loop
    if not coalesce(rr->'scores','{}'::jsonb) ? player_id then continue;end if;
    select value->>'to',coalesce((value->>'damage')::int,0) into target_id,hit from jsonb_array_elements(coalesce(rr->'attacks','[]'::jsonb)) where value->>'from'=player_id limit 1;
    if target_id is null then continue;end if;
    score:=coalesce((rr->'scores'->>player_id)::int,0);target_score:=coalesce((rr->'scores'->>target_id)::int,0);
    -- Allocate actual applied damage proportionally where multiple players hit one target.
    dealt:=case when coalesce((rr->'rawDamage'->>target_id)::int,0)>0 then floor(hit::numeric*coalesce((rr->'damage'->>target_id)::int,0)/(rr->'rawDamage'->>target_id)::int)::int else 0 end;
    select value into other_player from jsonb_array_elements(rr->'players') where value->>'id'=target_id limit 1;
    select value into player from jsonb_array_elements(rr->'players') where value->>'id'=player_id limit 1;
    if player->>'ability' is not null then cp_uses:=cp_uses+1;end if;
    normalized:=jsonb_build_object('round',rr->'round','scores',jsonb_build_array(score,target_score),'damage',jsonb_build_array(coalesce((rr->'damage'->>player_id)::int,0),dealt),'life',jsonb_build_array(player->'life',other_player->'life'));
    logs:=logs||jsonb_build_array(normalized);
    select value->>'faction' into oid from jsonb_array_elements(s->'players') where value->>'id'=target_id limit 1;
    if opponent_faction is null or (opponent_faction=player_faction and oid<>player_faction) then opponent_faction:=oid;end if;
   end loop;
   if jsonb_array_length(logs)=0 then continue;end if;
   rec:=jsonb_build_object('id','tables:'||new.id,'mode',mode,'date',to_char(new.updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'faction',player_faction,'opponent',opponent_faction,'outcome',result,'startingHp',15,'hp',jsonb_build_array(own_hp,enemy_hp),'roundLog',logs,'cpUses',cp_uses,'customDeck',false);
   previous_streak:=0;
   for prior in select payload from public.suits_online_rewards where user_id=uid order by played_at desc,match_id desc limit 5 loop if prior.payload->>'outcome'<>'win' then exit;end if;previous_streak:=previous_streak+1;end loop;
   xp:=suits_rewards_private.online_xp(rec,previous_streak);
   if xp>0 then
    rec:=rec||jsonb_build_object('xp',xp);
    insert into public.suits_online_rewards(user_id,match_id,mode,played_at,faction,xp,payload) values(uid,new.id,mode,new.updated_at,player_faction,xp,rec) on conflict do nothing;
    update public.suits_profiles set snapshot=snapshot where user_id=uid;
   end if;
  end loop;
 end if;
 return new;
exception when others then
 -- Never break match settlement if a legacy state format differs.
 raise warning 'SUITS online reward settlement failed for match %: %',new.id,sqlerrm;
 return new;
end $$;
revoke all on function suits_rewards_private.settle_online_match() from public,anon,authenticated;
create trigger suits_settle_warfare_xp after update of status on public.suits_pvp_matches for each row when (new.status='finished' and old.status is distinct from new.status) execute function suits_rewards_private.settle_online_match();
create trigger suits_settle_tables_xp after update of status on public.suits_table_matches for each row when (new.status='finished' and old.status is distinct from new.status) execute function suits_rewards_private.settle_online_match();
