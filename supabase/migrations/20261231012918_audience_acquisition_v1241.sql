-- Additive migration. Existing visit recorder and Today dashboard remain intact.
-- No source URLs, query strings, IP addresses, fingerprints or user agents are stored.
-- The browser token in signup metadata is optional, untrusted analytics attribution,
-- never an authorization decision. No signup trigger or dependency on telemetry.
create schema if not exists suits_audience_private;
revoke all on schema suits_audience_private from public,anon,authenticated;
grant usage on schema suits_audience_private to anon,authenticated;
create table if not exists suits_audience_private.config(
 singleton boolean primary key check(singleton), tracking_since timestamptz not null default now()
);
insert into suits_audience_private.config(singleton) values(true) on conflict do nothing;
create table if not exists suits_audience_private.browser_details(
 browser_id uuid primary key references suits_visit_private.browsers(browser_id) on delete cascade,
 observed_at timestamptz not null default now(),
 source text not null check(source in ('instagram','reddit','discord','google','facebook','youtube','tiktok','x','bing','newsletter','referral','other_campaign','other_referral','direct_unknown')),
 country text, region text, city text,
 classification text not null check(classification in ('likely_human','suspected_automation','internal','unknown'))
);
alter table suits_audience_private.config enable row level security;
alter table suits_audience_private.browser_details enable row level security;
revoke all on all tables in schema suits_audience_private from public,anon,authenticated;

create or replace function suits_audience_private.record_audience(p_browser uuid,p_source text,p_interaction boolean,p_internal boolean)
returns void language plpgsql security definer set search_path='' as $$
declare h jsonb:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
 uid uuid:=auth.uid(); src text; c text; r text; ct text; kind text; ua text;
begin
 if p_browser is null then return; end if;
 -- Respect browser privacy signals server-side too.
 if h->>'dnt'='1' or h->>'sec-gpc'='1' then return; end if;
 src:=case when p_source in ('instagram','reddit','discord','google','facebook','youtube','tiktok','x','bing','newsletter','referral','other_campaign','other_referral','direct_unknown') then p_source else 'direct_unknown' end;
 -- Only optional gateway header metadata is used; unavailable geography stays
 -- unknown. These headers are advisory, not a trusted identity or location.
 c:=upper(h->>'cf-ipcountry');
 if c is null or c !~ '^[A-Z]{2}$' or c in ('XX','T1') then c:=null; end if;
 r:=nullif(left(trim(coalesce(h->>'cf-region',h->>'cf-ipregion','')),80),'');
 ct:=nullif(left(trim(coalesce(h->>'cf-ipcity',h->>'cf-city','')),80),'');
 if c is null then r:=null;ct:=null; end if;
 if r is not null and r !~ '^[[:alpha:][:space:].''-]+$' then r:=null; end if;
 if ct is not null and ct !~ '^[[:alpha:][:space:].''-]+$' then ct:=null; end if;
 ua:=lower(left(coalesce(h->>'user-agent',''),512));
 kind:=case
  when coalesce(p_internal,false) or exists(select 1 from suits_dev_private.members where user_id=uid) then 'internal'
  when ua ~ '(bot|crawler|spider|headless|phantomjs|curl/|wget/|python-requests|playwright)' then 'suspected_automation'
  when coalesce(p_interaction,false) or uid is not null then 'likely_human'
  else 'unknown' end;
 perform suits_visit_private.record_visit(p_browser);
 insert into suits_audience_private.browser_details(browser_id,source,country,region,city,classification)
 values(p_browser,src,c,r,ct,kind)
 on conflict(browser_id) do update set
  country=coalesce(suits_audience_private.browser_details.country,excluded.country),
  region=case when suits_audience_private.browser_details.country is null or suits_audience_private.browser_details.country=excluded.country then coalesce(suits_audience_private.browser_details.region,excluded.region) else suits_audience_private.browser_details.region end,
  city=case when suits_audience_private.browser_details.country is null or (suits_audience_private.browser_details.country=excluded.country and (suits_audience_private.browser_details.region is null or suits_audience_private.browser_details.region=excluded.region)) then coalesce(suits_audience_private.browser_details.city,excluded.city) else suits_audience_private.browser_details.city end,
  classification=case when 'internal' in (suits_audience_private.browser_details.classification,excluded.classification) then 'internal'
   when 'suspected_automation' in (suits_audience_private.browser_details.classification,excluded.classification) then 'suspected_automation'
   when 'likely_human' in (suits_audience_private.browser_details.classification,excluded.classification) then 'likely_human' else 'unknown' end;
end $$;
create or replace function public.suits_record_audience_v1241(p_browser uuid,p_source text,p_interaction boolean,p_internal boolean)
returns void language sql security invoker set search_path='' as $$ select suits_audience_private.record_audience(p_browser,p_source,p_interaction,p_internal) $$;
revoke all on function suits_audience_private.record_audience(uuid,text,boolean,boolean),public.suits_record_audience_v1241(uuid,text,boolean,boolean) from public,anon,authenticated;
grant execute on function suits_audience_private.record_audience(uuid,text,boolean,boolean),public.suits_record_audience_v1241(uuid,text,boolean,boolean) to anon,authenticated;

create or replace function suits_audience_private.stats(p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); out jsonb;
begin
 if uid is null or not exists(select 1 from suits_dev_private.members where user_id=uid)
 or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null and not is_anonymous)
 then raise exception 'Dev Room access required' using errcode='42501'; end if;
 if p_days is null or p_days not in (1,7,30,90) then raise exception 'Invalid date window' using errcode='22023'; end if;
 with bounds as (
  select (now() at time zone 'America/Los_Angeles')::date today,
   (((now() at time zone 'America/Los_Angeles')::date-(p_days-1))::timestamp at time zone 'America/Los_Angeles') lo
 ), recent as (
  select b.browser_id,b.first_seen,coalesce(d.source,'unavailable') source,
   coalesce(d.country,'Unknown') country,coalesce(d.region,'Unknown') region,coalesce(d.city,'Unknown') city,
   coalesce(d.classification,'unknown') classification,b.first_seen>=z.lo is_new
  from suits_visit_private.browsers b
  join (select distinct v.browser_id from suits_visit_private.visits v,bounds z where v.started_at>=z.lo and v.started_at<=now()) v using(browser_id)
  left join suits_audience_private.browser_details d using(browser_id) cross join bounds z
 ), eligible as (
  select * from recent where is_new and classification not in ('internal','suspected_automation')
 ), signups as (
  select u.id, u.created_at,u.email_confirmed_at,u.raw_user_meta_data->>'suits_audience_browser' browser_token
  from auth.users u,bounds z where u.created_at>=z.lo and u.created_at<=now() and not u.is_anonymous
   and not exists(select 1 from suits_dev_private.members d where d.user_id=u.id)
 ), played as (
  select user_id,played_at from public.suits_matches
   where outcome in ('win','loss','draw') and payload->>'mode' in ('career','competitive')
    and lower(coalesce(payload->>'endReason','')) not in ('forfeit','disconnect','inactivity','abandoned','timeout')
  union all
  select user_id,played_at from public.suits_online_rewards
   where mode in ('warfare','tables') and payload->>'outcome' in ('win','loss','draw') and lower(coalesce(payload->>'endReason','')) not in ('forfeit','disconnect','inactivity','abandoned','timeout')
 ), links as (
  select e.browser_id,s.id,s.email_confirmed_at,
   exists(select 1 from played p where p.user_id=s.id and p.played_at>=s.created_at and p.played_at<=now()) activated
  from eligible e join signups s on s.browser_token=e.browser_id::text and s.created_at>=e.first_seen-interval '5 minutes'
 ), funnel as (
  select count(*) visitors,
    count(*) filter(where exists(select from links l where l.browser_id=e.browser_id)) registrations,
    count(*) filter(where exists(select from links l where l.browser_id=e.browser_id and l.email_confirmed_at is not null)) verified,
    count(*) filter(where exists(select from links l where l.browser_id=e.browser_id and l.email_confirmed_at is not null and l.activated)) activated
  from eligible e
 ), source_rows as (
  select e.source,count(*) visitors,count(*) filter(where exists(select from links l where l.browser_id=e.browser_id)) registrations,
  count(*) filter(where exists(select from links l where l.browser_id=e.browser_id and l.email_confirmed_at is not null and l.activated)) activated
  from eligible e group by e.source
 ), geo_rows as (
  select country,region,city,count(*) visitors from eligible group by country,region,city order by visitors desc,country,region,city limit 50
 ), class_rows as (
  select classification,count(*) visitors,count(*) filter(where is_new) new_visitors from recent group by classification
 ), first_play as (
  select p.user_id,(min(p.played_at) at time zone 'America/Los_Angeles')::date cohort
  from played p join auth.users u on u.id=p.user_id where u.email_confirmed_at is not null and not u.is_anonymous
  and not exists(select 1 from suits_dev_private.members d where d.user_id=p.user_id) group by p.user_id
 ), retention as (
  select horizon, count(*) filter(where f.cohort+horizon<z.today) eligible,
   count(*) filter(where f.cohort+horizon<z.today and exists(select 1 from played p where p.user_id=f.user_id and (p.played_at at time zone 'America/Los_Angeles')::date=f.cohort+horizon)) returned
  from (values(1),(7),(30)) v(horizon) cross join bounds z
  left join first_play f on f.cohort>=z.today-90 and f.cohort<z.today group by horizon
 )
 select jsonb_build_object(
 'asOf',now(),'days',p_days,'trackingSince',(select tracking_since from suits_audience_private.config where singleton),
 'uniqueBrowsers',(select count(*) from recent),'newBrowsers',(select count(*) from recent where is_new),
 'returningBrowsers',(select count(*) from recent where not is_new),
 'classifiedBrowsers',(select count(*) from recent where classification<>'unknown'),
 'funnel',(select to_jsonb(funnel) from funnel),
 'totalRegistrations',(select count(*) from signups),'totalVerified',(select count(*) from signups where email_confirmed_at is not null),
 'totalActivated',(select count(*) from signups s where email_confirmed_at is not null and exists(select 1 from played p where p.user_id=s.id and p.played_at>=s.created_at and p.played_at<=now())),
 'linkedAccounts',(select count(distinct id) from links),
 'sources',coalesce((select jsonb_agg(to_jsonb(s) order by visitors desc,source) from source_rows s),'[]'::jsonb),
 'geography',coalesce((select jsonb_agg(to_jsonb(g) order by visitors desc,country,region,city) from geo_rows g),'[]'::jsonb),
 'classification',coalesce((select jsonb_agg(to_jsonb(c) order by classification) from class_rows c),'[]'::jsonb),
 'retention',(select jsonb_agg(to_jsonb(r) order by horizon) from retention r)
 ) into out;
 return out;
end $$;
create or replace function public.suits_dev_audience_v1241(p_days integer)
returns jsonb language sql stable security invoker set search_path='' as $$ select suits_audience_private.stats(p_days) $$;
revoke all on function suits_audience_private.stats(integer),public.suits_dev_audience_v1241(integer) from public,anon,authenticated;
grant execute on function suits_audience_private.stats(integer),public.suits_dev_audience_v1241(integer) to authenticated;
