\set ON_ERROR_STOP on
-- Disposable PostgreSQL fixture, never run on production.
create role anon;
create role authenticated;
create schema auth;
create schema suits_dev_private;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table auth.users(id uuid primary key,created_at timestamptz not null,email_confirmed_at timestamptz,is_anonymous boolean not null default false);
create table public.suits_accounts(user_id uuid primary key references auth.users(id),created_at timestamptz not null default now());
create table suits_dev_private.members(user_id uuid primary key);
create table public.suits_matches(user_id uuid,played_at timestamptz);
create table public.suits_online_rewards(user_id uuid,played_at timestamptz);
\ir ../today-analytics-v1163.sql
\ir ../traffic-analytics-v2.sql
\ir ../traffic-analytics-v2.sql
begin;
do $$ begin
 if has_table_privilege('anon','suits_visit_private.account_attribution','SELECT')
 or has_table_privilege('authenticated','suits_visit_private.account_attribution','SELECT')
 or has_table_privilege('anon','suits_visit_private.visits','SELECT')
 or has_function_privilege('anon','public.suits_dev_acquisition()','EXECUTE')
 or has_function_privilege('anon','public.suits_link_visit_account(uuid)','EXECUTE')
 then raise exception 'Privacy grants incorrect'; end if;
 if suits_visit_private.classify_traffic('Googlebot/2.1',false,true)<>'bot'
 or suits_visit_private.classify_traffic('Chrome (compatible; meta-webindexer/1.1)',false,true)<>'bot'
 or suits_visit_private.classify_traffic('HeadlessChrome',false,true)<>'automation'
 or suits_visit_private.classify_traffic('Chrome',true,true)<>'automation'
 or suits_visit_private.classify_traffic('Chrome',false,false)<>'unconfirmed'
 or suits_visit_private.classify_traffic('Chrome',false,true)<>'engaged'
 then raise exception 'Classification failed'; end if;
 if suits_visit_private.clean_tag('user@example.com') is not null or suits_visit_private.clean_host('https://reddit.com/private') is not null
 or suits_visit_private.clean_host('playsuits.app') is not null then raise exception 'Sanitization failed'; end if;
end $$;
set local role anon;
set local request.headers = '{"user-agent":"Googlebot/2.1"}';
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000001',null,null,null,null,true,false);
set local request.headers = '{"user-agent":"Chrome (compatible; meta-webindexer/1.1)"}';
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000002',null,null,null,null,true,false);
set local request.headers = '{"user-agent":"Chrome/159"}';
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000003','www.reddit.com','Reddit','social','launch',false,false);
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000003','facebook.com','facebook','social','different',true,false);
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000001',null,null,null,null,true,false);
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000004','google.com',null,null,null,true,true);
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000005',null,null,null,null,false,false);
select public.suits_record_visit('00000000-0000-4000-8000-000000000006');
set local request.headers = '{"user-agent":"Chrome","sec-gpc":"1"}';
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000007',null,null,null,null,true,false);
set local request.headers = '{"user-agent":"Chrome","dnt":"1"}';
select public.suits_record_visit_v2('00000000-0000-4000-8000-000000000008',null,null,null,null,true,false);
reset role;
do $$ begin
 if (select count(*) from suits_visit_private.visits)<>6 then raise exception 'Session dedupe or privacy failed'; end if;
 if not exists(select 1 from suits_visit_private.visits where browser_id='00000000-0000-4000-8000-000000000003' and traffic_class='engaged' and source='reddit' and campaign='launch') then raise exception 'First-touch/engagement failed'; end if;
 if not exists(select 1 from suits_visit_private.visits where browser_id='00000000-0000-4000-8000-000000000001' and traffic_class='bot') then raise exception 'Bot was promoted'; end if;
end $$;
insert into auth.users values
 ('10000000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp(),false),
 ('10000000-0000-4000-8000-000000000002',clock_timestamp(),clock_timestamp(),false),
 ('10000000-0000-4000-8000-000000000003',clock_timestamp()-interval '30 days',clock_timestamp(),false),
 ('10000000-0000-4000-8000-000000000004',clock_timestamp(),null,false);
insert into public.suits_accounts(user_id) select id from auth.users;
insert into suits_dev_private.members values ('10000000-0000-4000-8000-000000000001');
set local role authenticated;
set local request.headers = '{"user-agent":"Chrome"}';
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
select public.suits_link_visit_account('00000000-0000-4000-8000-000000000003');
select public.suits_link_visit_account('00000000-0000-4000-8000-000000000005');
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
select public.suits_link_visit_account('00000000-0000-4000-8000-000000000001');
select public.suits_link_visit_account('00000000-0000-4000-8000-000000000003');
do $$ begin
 begin perform public.suits_dev_acquisition(); raise exception 'Non-dev gained access'; exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select public.suits_link_visit_account('00000000-0000-4000-8000-000000000003');
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000004';
select public.suits_link_visit_account('00000000-0000-4000-8000-000000000003');
reset role;
insert into public.suits_matches values ('10000000-0000-4000-8000-000000000001',clock_timestamp());
do $$ begin
 if (select count(*) from suits_visit_private.account_attribution)<>2 then raise exception 'Attribution eligibility/idempotence failed'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
do $$ declare d jsonb:=public.suits_dev_acquisition(); begin
 if (d->>'rawSessions')::int<>6 or (d->>'botSessions')::int<>2 or (d->>'automationSessions')::int<>1 or
 (d->>'legacySessions')::int<>1 or (d->>'eligibleBrowsers')::int<>2 or (d->>'engagedBrowsers')::int<>1 or
 (d->>'convertedBrowsers')::int<>1 or (d->>'registrations')::int<>2 or (d->>'firstMatchPlayers')::int<>1
 then raise exception 'Funnel counts incorrect: %',d; end if;
 if not exists(select 1 from jsonb_array_elements(d->'sources') x where x->>'source'='reddit' and (x->>'sessions')::int=1 and (x->>'registrations')::int=2 and (x->>'players')::int=1) then raise exception 'Source counts duplicated: %',d; end if;
end $$;
reset role;
rollback;
