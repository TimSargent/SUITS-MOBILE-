-- Additive migration. Apply before publishing the updated client. Legacy sessions remain unknown.
begin;
alter table suits_visit_private.visits
 add column if not exists traffic_class text not null default 'legacy'
 check (traffic_class in ('legacy','bot','automation','unconfirmed','engaged')),
 add column if not exists referrer_host text,
 add column if not exists source text,
 add column if not exists medium text,
 add column if not exists campaign text;
alter table suits_visit_private.config add column if not exists attribution_since timestamptz not null default now();

-- A private, one-time association with a verified registration, exclusively for aggregate reporting.
create table if not exists suits_visit_private.account_attribution (
 user_id uuid primary key references public.suits_accounts(user_id) on delete cascade,
 browser_id uuid not null, visit_started_at timestamptz not null,
 signup_at timestamptz not null,
 foreign key(browser_id,visit_started_at) references suits_visit_private.visits(browser_id,started_at) on delete cascade
);
alter table suits_visit_private.account_attribution enable row level security;
revoke all on suits_visit_private.account_attribution from public,anon,authenticated;
create index if not exists suits_attribution_visit_idx on suits_visit_private.account_attribution(visit_started_at,browser_id);

create or replace function suits_visit_private.clean_tag(p_value text) returns text
language sql immutable set search_path='' as $$
 select case when lower(btrim(p_value)) ~ '^[a-z0-9][a-z0-9_.-]{0,63}$' then lower(btrim(p_value)) end
$$;
create or replace function suits_visit_private.clean_host(p_value text) returns text
language sql immutable set search_path='' as $$
 select case when length(p_value)<=253 and lower(p_value) ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
 and lower(p_value) !~ '(^|\.)playsuits\.app$' then lower(p_value) end
$$;
create or replace function suits_visit_private.traffic_source(p_host text,p_tag text) returns text
language sql immutable set search_path='' as $$
 select coalesce(p_tag,case
 when p_host ~ '(^|\.)reddit\.com$|(^|\.)redd\.it$' then 'reddit'
 when p_host ~ '(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$' then 'facebook'
 when p_host ~ '(^|\.)instagram\.com$' then 'instagram'
 when p_host ~ '(^|\.)google\.[a-z.]+$' then 'google'
 when p_host ~ '(^|\.)bing\.com$' then 'bing'
 when p_host ~ '(^|\.)discord(app)?\.com$|(^|\.)discord\.gg$' then 'discord'
 when p_host ~ '(^|\.)youtube\.com$|(^|\.)youtu\.be$' then 'youtube'
 when p_host ~ '(^|\.)tiktok\.com$' then 'tiktok'
 when p_host ~ '(^|\.)(x|twitter)\.com$|(^|\.)t\.co$' then 'x'
 when p_host is not null then p_host else 'direct-or-unknown' end)
$$;
create or replace function suits_visit_private.classify_traffic(p_ua text,p_automated boolean,p_engaged boolean) returns text
language sql immutable set search_path='' as $$
 select case
 when coalesce(p_ua,'') ~* '(googlebot|bingbot|meta-webindexer|facebookexternalhit|facebot|applebot|duckduckbot|yandexbot|baiduspider|petalbot|bytespider|gptbot|oai-searchbot|claudebot|perplexitybot|ahrefsbot|semrushbot|mj12bot|crawler|spider|slurp|bot([/; )]|$))' then 'bot'
 when coalesce(p_automated,false) or coalesce(p_ua,'') ~* '(headlesschrome|phantomjs|playwright|puppeteer|selenium|python-requests|curl/|wget/)' then 'automation'
 when coalesce(p_engaged,false) and nullif(p_ua,'') is not null then 'engaged'
 else 'unconfirmed' end
$$;

create or replace function suits_visit_private.record_visit_v2(p_browser uuid,p_referrer text,p_source text,p_medium text,p_campaign text,p_engaged boolean,p_automated boolean) returns void
language plpgsql security definer set search_path='' as $$
declare
 h jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 cls text; host text; src text; med text; camp text; latest timestamptz;
begin
 if p_browser is null or h->>'dnt'='1' or h->>'sec-gpc'='1' then return; end if;
 cls:=suits_visit_private.classify_traffic(h->>'user-agent',p_automated,p_engaged);
 host:=suits_visit_private.clean_host(p_referrer);
 src:=suits_visit_private.traffic_source(host,suits_visit_private.clean_tag(p_source));
 med:=suits_visit_private.clean_tag(p_medium); camp:=suits_visit_private.clean_tag(p_campaign);
 -- Existing writer serializes concurrent tabs and starts a new session after 30 minutes idle.
 perform suits_visit_private.record_visit(p_browser);
 select max(started_at) into latest from suits_visit_private.visits where browser_id=p_browser;
 update suits_visit_private.visits v set
  traffic_class=case
   when v.traffic_class='bot' or cls='bot' then 'bot'
   when v.traffic_class='automation' or cls='automation' then 'automation'
   when v.traffic_class='engaged' or cls='engaged' then 'engaged'
   else cls end,
  referrer_host=case when v.traffic_class='legacy' then host else v.referrer_host end,
  source=case when v.traffic_class='legacy' then src else v.source end,
  medium=case when v.traffic_class='legacy' then med else v.medium end,
  campaign=case when v.traffic_class='legacy' then camp else v.campaign end
 where v.browser_id=p_browser and v.started_at=latest;
end $$;
create or replace function public.suits_record_visit_v2(p_browser uuid,p_referrer text,p_source text,p_medium text,p_campaign text,p_engaged boolean,p_automated boolean) returns void
language sql security invoker set search_path='' as $$
 select suits_visit_private.record_visit_v2(p_browser,p_referrer,p_source,p_medium,p_campaign,p_engaged,p_automated)
$$;
-- Keep old clients operational; their unattributed visits retain legacy status unless v2 observes them.
revoke all on function suits_visit_private.clean_tag(text),suits_visit_private.clean_host(text),suits_visit_private.traffic_source(text,text),suits_visit_private.classify_traffic(text,boolean,boolean) from public,anon,authenticated;
revoke all on function suits_visit_private.record_visit_v2(uuid,text,text,text,text,boolean,boolean),public.suits_record_visit_v2(uuid,text,text,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function suits_visit_private.record_visit_v2(uuid,text,text,text,text,boolean,boolean),public.suits_record_visit_v2(uuid,text,text,text,text,boolean,boolean) to anon,authenticated;

create or replace function suits_visit_private.link_account(p_browser uuid) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); created timestamptz;
 h jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
begin
 if uid is null or p_browser is null or h->>'dnt'='1' or h->>'sec-gpc'='1' then return; end if;
 -- Use authenticated identity and real signup timestamps, not caller-supplied account IDs.
 select u.created_at into created from auth.users u join public.suits_accounts a on a.user_id=u.id
 where u.id=uid and u.email_confirmed_at is not null and not u.is_anonymous and u.created_at>=now()-interval '7 days';
 if created is null then return; end if;
 insert into suits_visit_private.account_attribution(user_id,browser_id,visit_started_at,signup_at)
 select uid,v.browser_id,v.started_at,created
 from suits_visit_private.visits v
 where v.browser_id=p_browser and v.started_at<=created and v.started_at>=created-interval '7 days'
 and v.traffic_class in ('unconfirmed','engaged')
 order by v.started_at asc limit 1
 on conflict(user_id) do nothing;
end $$;
create or replace function public.suits_link_visit_account(p_browser uuid) returns void
language sql security invoker set search_path='' as $$ select suits_visit_private.link_account(p_browser) $$;
revoke all on function suits_visit_private.link_account(uuid),public.suits_link_visit_account(uuid) from public,anon,authenticated;
grant execute on function suits_visit_private.link_account(uuid),public.suits_link_visit_account(uuid) to authenticated;

create or replace function suits_visit_private.acquisition_stats() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); result jsonb;
begin
 if uid is null or not exists(select 1 from suits_dev_private.members where user_id=uid)
 or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null and not is_anonymous)
 then raise exception 'Dev Room access required' using errcode='42501'; end if;
 with bounds as (
  select date_trunc('day',now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles' lo,
  (date_trunc('day',now() at time zone 'America/Los_Angeles')+interval '1 day') at time zone 'America/Los_Angeles' hi
 ), visits as (
  select v.*,b.first_seen from suits_visit_private.visits v join suits_visit_private.browsers b using(browser_id),bounds d
  where v.started_at>=d.lo and v.started_at<d.hi
 ), eligible as (
  select * from visits where traffic_class in ('unconfirmed','engaged')
 ), linked as (
  select a.*,e.source,e.medium,e.campaign,
   exists(select 1 from public.suits_matches m where m.user_id=a.user_id and m.played_at>=a.signup_at)
   or exists(select 1 from public.suits_online_rewards r where r.user_id=a.user_id and r.played_at>=a.signup_at) as played
  from suits_visit_private.account_attribution a join eligible e on e.browser_id=a.browser_id and e.started_at=a.visit_started_at
 ), sources as (
  select e.source,e.medium,e.campaign,count(distinct (e.browser_id,e.started_at)) sessions,count(distinct e.browser_id) browsers,
   count(distinct e.browser_id) filter(where e.traffic_class='engaged') engaged,
   count(distinct a.user_id) registrations,count(distinct a.user_id) filter(where a.played) players
  from eligible e left join lateral (
   select user_id,played from linked l where l.browser_id=e.browser_id and l.visit_started_at=e.started_at
  ) a on true
  group by e.source,e.medium,e.campaign
  order by browsers desc,e.source,e.medium,e.campaign limit 30
 )
 select jsonb_build_object(
  'asOf',now(),'trackingSince',(select attribution_since from suits_visit_private.config where singleton),
  'rawSessions',(select count(*) from visits),'botSessions',(select count(*) from visits where traffic_class='bot'),
  'automationSessions',(select count(*) from visits where traffic_class='automation'),'legacySessions',(select count(*) from visits where traffic_class='legacy'),
  'unconfirmedSessions',(select count(*) from visits where traffic_class='unconfirmed'),
  'engagedSessions',(select count(*) from visits where traffic_class='engaged'),
  'eligibleBrowsers',(select count(distinct browser_id) from eligible),
  'engagedBrowsers',(select count(distinct browser_id) from eligible where traffic_class='engaged'),
  'convertedBrowsers',(select count(distinct browser_id) from linked),
  'registrations',(select count(*) from linked),'firstMatchPlayers',(select count(*) from linked where played),
  'sources',coalesce((select jsonb_agg(to_jsonb(sources) order by browsers desc,source,medium,campaign) from sources),'[]'::jsonb)
 ) into result;
 return result;
end $$;
create or replace function public.suits_dev_acquisition() returns jsonb
language sql stable security invoker set search_path='' as $$ select suits_visit_private.acquisition_stats() $$;
revoke all on function suits_visit_private.acquisition_stats(),public.suits_dev_acquisition() from public,anon,authenticated;
grant execute on function suits_visit_private.acquisition_stats(),public.suits_dev_acquisition() to authenticated;
commit;
