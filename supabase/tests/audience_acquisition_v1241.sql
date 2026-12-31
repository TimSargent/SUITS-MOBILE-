\set ON_ERROR_STOP on
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table auth.users(id uuid primary key,created_at timestamptz not null,email_confirmed_at timestamptz,is_anonymous boolean default false,raw_user_meta_data jsonb default '{}');
create schema suits_dev_private;
create table suits_dev_private.members(user_id uuid primary key);
create table public.suits_matches(user_id uuid,played_at timestamptz,outcome text,payload jsonb);
create table public.suits_online_rewards(user_id uuid,played_at timestamptz,mode text,payload jsonb);
\ir legacy_visit_fixture.sql
\ir ../migrations/20261231012918_audience_acquisition_v1241.sql
insert into auth.users(id,created_at,email_confirmed_at) values('10000000-0000-0000-0000-000000000001',now()-interval '100 days',now()),('10000000-0000-0000-0000-000000000002',now()-interval '100 days',now());
insert into suits_dev_private.members values('10000000-0000-0000-0000-000000000001');
set role anon;
select set_config('request.headers','{"cf-ipcountry":"US","cf-region":"California","cf-ipcity":"Fresno","user-agent":"Mozilla/5.0"}',false);
select public.suits_record_audience_v1241('20000000-0000-0000-0000-000000000001','instagram',true,false);
select public.suits_record_audience_v1241('20000000-0000-0000-0000-000000000001','reddit',true,false);
select set_config('request.headers','{"user-agent":"HeadlessChrome"}',false);
select public.suits_record_audience_v1241('20000000-0000-0000-0000-000000000002','reddit',false,false);
select set_config('request.headers','{}',false);
select public.suits_record_audience_v1241('20000000-0000-0000-0000-000000000003','google',false,true);
select public.suits_record_audience_v1241('20000000-0000-0000-0000-000000000004','discord',false,false);
select set_config('request.headers','{"sec-gpc":"1"}',false);
select public.suits_record_audience_v1241('20000000-0000-0000-0000-000000000005','google',true,false);
do $$ begin
 begin perform public.suits_dev_audience_v1241(7); raise exception 'anon stats accessible'; exception when insufficient_privilege then null; end;
 begin perform * from suits_audience_private.browser_details; raise exception 'anon table accessible'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into auth.users values('10000000-0000-0000-0000-000000000003',now(),now(),false,'{"suits_audience_browser":"20000000-0000-0000-0000-000000000001"}');
insert into public.suits_matches values('10000000-0000-0000-0000-000000000003',now(),'win','{"mode":"career"}');
-- An older cohort with exact day 1, 7 and 30 returns.
insert into public.suits_matches select '10000000-0000-0000-0000-000000000002',(((now() at time zone 'America/Los_Angeles')::date - 40 + d)::timestamp + interval '12 hours') at time zone 'America/Los_Angeles','win','{"mode":"career"}' from unnest(array[0,1,7,30]) d;
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false);
do $$ begin
 begin perform public.suits_dev_audience_v1241(7);raise exception 'non-dev stats accessible';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
do $$ declare j jsonb; begin
 j:=public.suits_dev_audience_v1241(7);
 assert (j->>'uniqueBrowsers')::int=4,j::text;
 assert (j->'funnel'->>'visitors')::int=2,j::text;
 assert (j->'funnel'->>'registrations')::int=1,j::text;
 assert (j->'funnel'->>'verified')::int=1,j::text;
 assert (j->'funnel'->>'activated')::int=1,j::text;
 assert j->'sources' @> '[{"source":"instagram","visitors":1,"activated":1}]',j::text;
 assert j->'geography' @> '[{"country":"US","region":"California","city":"Fresno","visitors":1}]',j::text;
 assert j->'geography' @> '[{"country":"Unknown","visitors":1}]',j::text;
 assert j->'classification' @> '[{"classification":"suspected_automation","visitors":1},{"classification":"internal","visitors":1}]',j::text;
 assert j->'retention' @> '[{"horizon":1,"eligible":1,"returned":1},{"horizon":7,"eligible":1,"returned":1},{"horizon":30,"eligible":1,"returned":1}]',j::text;
 begin perform public.suits_dev_audience_v1241(2);raise exception 'invalid window accepted';exception when invalid_parameter_value then null;end;
end $$;
reset role;
