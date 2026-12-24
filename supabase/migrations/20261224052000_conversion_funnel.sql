-- Internal, optional onboarding funnel. No direct access to identity-bearing rows.
create schema if not exists suits_funnel_private;
revoke all on schema suits_funnel_private from public,anon,authenticated;
create table if not exists suits_funnel_private.config(singleton boolean primary key check(singleton),tracking_since timestamptz not null);
insert into suits_funnel_private.config values(true,now()) on conflict do nothing;
create table if not exists suits_funnel_private.events(
 user_id uuid not null references auth.users(id) on delete cascade,
 stage text not null check(stage in ('account_active','intro_started','intro_completed','intro_skipped','training_started','training_completed','training_exited')),
 day date not null, occurred_at timestamptz not null,
 primary key(user_id,stage,day)
);
create table if not exists suits_funnel_private.attribution(
 user_id uuid primary key references auth.users(id) on delete cascade,
 browser_id uuid not null references suits_visit_private.browsers(browser_id) on delete cascade,
 linked_at timestamptz not null
);
create index if not exists suits_funnel_events_day on suits_funnel_private.events(day,stage);
create index if not exists suits_funnel_attribution_browser on suits_funnel_private.attribution(browser_id);
alter table suits_funnel_private.config enable row level security;
alter table suits_funnel_private.events enable row level security;
alter table suits_funnel_private.attribution enable row level security;
revoke all on all tables in schema suits_funnel_private from public,anon,authenticated;
create or replace function public.suits_record_funnel(p_stage text,p_browser uuid default null) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); t timestamptz:=clock_timestamp(); registered timestamptz;
begin
 if uid is null or p_stage is null or p_stage not in ('account_active','intro_started','intro_completed','intro_skipped','training_started','training_completed','training_exited') then
  raise exception 'Invalid funnel event' using errcode='42501';
 end if;
 select created_at into registered from auth.users where id=uid and email_confirmed_at is not null and not is_anonymous;
 if registered is null then raise exception 'Verified account required' using errcode='42501';end if;
 insert into suits_funnel_private.events values(uid,p_stage,(t at time zone 'America/Los_Angeles')::date,t) on conflict do nothing;
 -- First-touch signup attribution is best-effort, same-browser, limited to seven days.
 -- Neither an event nor attribution grants XP, access, or other game privileges.
 if p_stage='account_active' and p_browser is not null then
  insert into suits_funnel_private.attribution
   select uid,b.browser_id,t from suits_visit_private.browsers b
   where b.browser_id=p_browser and b.first_seen<=registered
    and registered<b.first_seen+interval '7 days' and registered>=t-interval '7 days'
    and registered>=(select tracking_since from suits_funnel_private.config where singleton)
   on conflict(user_id) do nothing;
 end if;
end $$;
revoke all on function public.suits_record_funnel(text,uuid) from public,anon,authenticated;
grant execute on function public.suits_record_funnel(text,uuid) to authenticated;
-- Cohorts are based on Pacific calendar signup day. Day-one is the next calendar
-- day, not the next 24 rolling hours. All counts are aggregates, not identifiers.
create or replace function suits_funnel_private.stats(p_day date) returns jsonb
language sql stable security definer set search_path='' as $$
with bounds as (
 select p_day as cohort_day,p_day::timestamp at time zone 'America/Los_Angeles' lo,(p_day+1)::timestamp at time zone 'America/Los_Angeles' hi,(p_day+2)::timestamp at time zone 'America/Los_Angeles' next_hi
), config as (select tracking_since from suits_funnel_private.config where singleton),
cohort as (
 select u.id,u.created_at,u.email_confirmed_at from auth.users u,bounds b,config c
 where not u.is_anonymous and u.created_at>=greatest(b.lo,c.tracking_since) and u.created_at<b.hi
), facts as (
 select c.id,c.email_confirmed_at is not null verified,
 exists(select 1 from public.suits_accounts a where a.user_id=c.id) setup,
 exists(select 1 from suits_funnel_private.events e where e.user_id=c.id and e.stage='intro_started') intro_opened,
 exists(select 1 from suits_funnel_private.events e where e.user_id=c.id and e.stage='intro_completed') intro_completed,
 exists(select 1 from suits_funnel_private.events e where e.user_id=c.id and e.stage='intro_skipped') intro_skipped,
 exists(select 1 from suits_funnel_private.events e where e.user_id=c.id and e.stage='training_started') training_started,
 exists(select 1 from suits_funnel_private.events e where e.user_id=c.id and e.stage='training_completed') training_completed,
 exists(select 1 from suits_funnel_private.events e where e.user_id=c.id and e.stage='training_exited') training_exited,
 (exists(select 1 from public.suits_matches m where m.user_id=c.id and m.played_at>=c.created_at and m.outcome in ('win','loss','draw'))
 or exists(select 1 from public.suits_online_rewards o where o.user_id=c.id and o.played_at>=c.created_at)) first_match,
 (exists(select 1 from suits_funnel_private.events e,bounds b where e.user_id=c.id and e.stage='account_active' and e.day=b.cohort_day+1)
 or exists(select 1 from public.suits_matches m,bounds b where m.user_id=c.id and m.played_at>=b.hi and m.played_at<b.next_hi)
 or exists(select 1 from public.suits_online_rewards o,bounds b where o.user_id=c.id and o.played_at>=b.hi and o.played_at<b.next_hi)) returned
 from cohort c
), visitors as (
 select v.browser_id from suits_visit_private.browsers v,bounds b,config c where v.first_seen>=greatest(b.lo,c.tracking_since) and v.first_seen<b.hi
)
select jsonb_build_object('day',p_day,'trackingSince',(select tracking_since from config),'cohortCovered',(select tracking_since<hi from config,bounds),'partialCohort',(select tracking_since>lo from config,bounds),'dayOneFinal',now()>=(select next_hi from bounds),
 'firstTimeBrowsers',(select count(*) from visitors),
 'attributedBrowsers',(select count(distinct a.browser_id) from suits_funnel_private.attribution a join visitors v using(browser_id)),
 'signups',count(*),'verified',count(*) filter(where verified),'setup',count(*) filter(where verified and setup),
 'introOpened',count(*) filter(where intro_opened),'introCompleted',count(*) filter(where intro_completed),'introSkipped',count(*) filter(where intro_skipped),
 'trainingStarted',count(*) filter(where training_started),'trainingCompleted',count(*) filter(where training_completed),'trainingExited',count(*) filter(where training_exited),
 'firstMatch',count(*) filter(where first_match),'dayOneReturned',count(*) filter(where returned)) from facts;
$$;
revoke all on function suits_funnel_private.stats(date) from public,anon,authenticated;
create or replace function public.suits_dev_funnel() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();d date:=(now() at time zone 'America/Los_Angeles')::date;
begin
 if uid is null or not exists(select 1 from suits_dev_private.members where user_id=uid)
  or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null and not is_anonymous)
 then raise exception 'Dev Room access required' using errcode='42501';end if;
 return jsonb_build_object('today',suits_funnel_private.stats(d),'yesterday',suits_funnel_private.stats(d-1),'prior',suits_funnel_private.stats(d-2));
end $$;
revoke all on function public.suits_dev_funnel() from public,anon,authenticated;
grant execute on function public.suits_dev_funnel() to authenticated;
