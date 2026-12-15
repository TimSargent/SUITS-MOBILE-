-- First-party visit sessions, without account IDs, IP addresses or URL parameters.
create schema if not exists suits_visit_private;
revoke all on schema suits_visit_private from public,anon,authenticated;
grant usage on schema suits_visit_private to anon,authenticated;
create table if not exists suits_visit_private.browsers (
 browser_id uuid primary key, first_seen timestamptz not null, last_seen timestamptz not null
);
create table if not exists suits_visit_private.visits (
 browser_id uuid not null references suits_visit_private.browsers(browser_id) on delete cascade,
 started_at timestamptz not null, primary key(browser_id,started_at)
);
create index if not exists suits_visits_started_idx on suits_visit_private.visits(started_at);
create table if not exists suits_visit_private.config (singleton boolean primary key check(singleton), tracking_since timestamptz not null);
insert into suits_visit_private.config values(true,now()) on conflict do nothing;
alter table suits_visit_private.browsers enable row level security;
alter table suits_visit_private.visits enable row level security;
alter table suits_visit_private.config enable row level security;
revoke all on all tables in schema suits_visit_private from public,anon,authenticated;
create or replace function suits_visit_private.record_visit(p_browser uuid) returns void
language plpgsql security definer set search_path='' as $$
declare t timestamptz:=clock_timestamp(); prev timestamptz;
begin
 if p_browser is null then return; end if;
 -- Serialize requests from the same browser (including concurrent tabs).
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_browser::text,74162));
 select last_seen into prev from suits_visit_private.browsers where browser_id=p_browser;
 if prev is null then
  insert into suits_visit_private.browsers values(p_browser,t,t);
 elsif t>prev+interval '1 minute' then
  update suits_visit_private.browsers set last_seen=t where browser_id=p_browser;
 end if;
 if prev is null or t>=prev+interval '30 minutes' then
  insert into suits_visit_private.visits values(p_browser,t);
 end if;
end $$;
create or replace function public.suits_record_visit(p_browser uuid) returns void
language sql security invoker set search_path='' as $$ select suits_visit_private.record_visit(p_browser) $$;
revoke all on function suits_visit_private.record_visit(uuid),public.suits_record_visit(uuid) from public,anon,authenticated;
grant execute on function suits_visit_private.record_visit(uuid),public.suits_record_visit(uuid) to anon,authenticated;

create or replace function suits_visit_private.today_stats() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare out jsonb; uid uuid:=auth.uid();
begin
 if uid is null or not exists(select 1 from suits_dev_private.members where user_id=uid)
 or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null and not is_anonymous)
 then raise exception 'Dev Room access required' using errcode='42501'; end if;
 with bounds as (
 select (now() at time zone 'America/Los_Angeles')::date as day,
 date_trunc('day',now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles' as lo,
 (date_trunc('day',now() at time zone 'America/Los_Angeles')+interval '1 day') at time zone 'America/Los_Angeles' as hi
 ), solo as (
 select m.* from public.suits_matches m,bounds b where played_at>=b.lo and played_at<b.hi
 ), pvp as (
 select m.* from public.suits_pvp_matches m,bounds b where status='finished' and updated_at>=b.lo and updated_at<b.hi and coalesce(state->>'endReason','') not in ('forfeit','disconnect','inactivity')
 ), tbl as (
 select m.* from public.suits_table_matches m,bounds b where status='finished' and updated_at>=b.lo and updated_at<b.hi
 ), participants as (
 select user_id,faction from solo union all
 select p1,state#>>'{players,0,faction}' from pvp union all
 select p2,state#>>'{players,1,faction}' from pvp union all
 select a.user_id,j.value->>'faction' from tbl t cross join lateral jsonb_array_elements(case when jsonb_typeof(t.state->'players')='array' then t.state->'players' else '[]'::jsonb end) j join public.suits_accounts a on a.user_id::text=j.value->>'id'
 ), visits as (
 select v.browser_id,br.first_seen,b.lo from suits_visit_private.visits v join suits_visit_private.browsers br using(browser_id),bounds b where v.started_at>=b.lo and v.started_at<b.hi
 ), top_player as (
 select a.screen_name,count(*) games from participants p join public.suits_accounts a using(user_id) group by a.screen_name order by count(*) desc,a.screen_name limit 1
 ), top_faction as (
 select faction,count(*) games from participants where faction is not null group by faction order by count(*) desc,faction limit 1
 ), best_solo as (
 select faction,count(*) games,count(*) filter(where outcome='win') wins from solo group by faction order by (count(*) filter(where outcome='win'))::numeric/count(*) desc,count(*) desc,faction limit 1
 ), durations as (
 select (r.receipt->>'durationMs')::numeric/1000 seconds from suits_dev_private.match_replays r,bounds b where r.received_at>=b.lo and r.received_at<b.hi and jsonb_typeof(r.receipt->'durationMs')='number' and (r.receipt->>'durationMs')::numeric>0
 union all select (e.value->>'ms')::numeric/1000 from pvp p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.state#>'{trace,events}')='array' then p.state#>'{trace,events}' else '[]'::jsonb end) e where e.value->>'kind'='match-end' and jsonb_typeof(e.value->'ms')='number' and (e.value->>'ms')::numeric>0
 )
 select jsonb_build_object('asOf',now(),'day',b.day,'trackingSince',(select tracking_since from suits_visit_private.config where singleton),
 'pageVisits',(select count(*) from visits),'uniqueVisitors',(select count(distinct browser_id) from visits),'returningVisitors',(select count(distinct browser_id) from visits where first_seen<lo),
 'newPlayers',(select count(*) from public.suits_accounts where created_at>=b.lo and created_at<b.hi),
 'activePlayers',(select count(distinct user_id) from participants),
 'onlineNow',(select count(*) from public.suits_pvp_presence where seen_at>=now()-interval '30 seconds'),
 'soloMatches',(select count(*) from solo),'careerMatches',(select count(*) from solo where payload->>'mode'='career'),
 'warfareMatches',(select count(*) from pvp),'rankedMatches',(select count(*) from pvp where state->'ranked'='true'::jsonb),
 'tablesMatches',(select count(*) from tbl),
 'xp',(select coalesce(sum(xp),0) from solo)+(select coalesce(sum(xp),0) from public.suits_online_rewards where played_at>=b.lo and played_at<b.hi)+(select coalesce(sum(xp),0) from public.suits_daily_awards where awarded_at>=b.lo and awarded_at<b.hi),
 'dailyChallenges',(select count(*) from public.suits_daily_awards where awarded_at>=b.lo and awarded_at<b.hi),
 'topPlayer',(select to_jsonb(top_player) from top_player),'topFaction',(select to_jsonb(top_faction) from top_faction),
 'bestSoloFaction',(select to_jsonb(best_solo) from best_solo),
 'timedMatches',(select count(*) from durations),'meanSeconds',(select round(avg(seconds)) from durations))
 into out from bounds b;
 return out;
end $$;
create or replace function public.suits_dev_today() returns jsonb language sql stable security invoker set search_path='' as $$ select suits_visit_private.today_stats() $$;
revoke all on function suits_visit_private.today_stats(),public.suits_dev_today() from public,anon,authenticated;
grant execute on function suits_visit_private.today_stats(),public.suits_dev_today() to authenticated;
