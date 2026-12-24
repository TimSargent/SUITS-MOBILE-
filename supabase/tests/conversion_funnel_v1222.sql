\set ON_ERROR_STOP on
begin;
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
create table auth.users(id uuid primary key,created_at timestamptz not null,email_confirmed_at timestamptz,is_anonymous boolean not null default false);
create schema suits_visit_private;
create table suits_visit_private.browsers(browser_id uuid primary key,first_seen timestamptz not null);
create schema suits_dev_private;
create table suits_dev_private.members(user_id uuid primary key);
create table public.suits_accounts(user_id uuid primary key);
create table public.suits_matches(user_id uuid,played_at timestamptz,outcome text);
create table public.suits_online_rewards(user_id uuid,played_at timestamptz);
\ir ../migrations/20261224052000_conversion_funnel.sql
update suits_funnel_private.config set tracking_since=(current_date-4)::timestamp at time zone 'America/Los_Angeles';
insert into auth.users values
 ('10000000-0000-4000-8000-000000000001',now()-interval '1 minute',now(),false),
 ('10000000-0000-4000-8000-000000000002',now()-interval '1 minute',null,false),
 ('10000000-0000-4000-8000-000000000003',now()-interval '10 days',now(),false),
 ('10000000-0000-4000-8000-000000000004',((now() at time zone 'America/Los_Angeles')::date-2)::timestamp at time zone 'America/Los_Angeles',now(),false);
insert into suits_visit_private.browsers values('20000000-0000-4000-8000-000000000001',now()-interval '2 minutes');
insert into suits_dev_private.members values('10000000-0000-4000-8000-000000000003');
insert into public.suits_accounts values('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000004');
insert into public.suits_matches values('10000000-0000-4000-8000-000000000001',now(),'win');
insert into public.suits_funnel_private.events values('10000000-0000-4000-8000-000000000004','account_active',(now() at time zone 'America/Los_Angeles')::date-1,now()-interval '1 day');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.suits_record_funnel('account_active','20000000-0000-4000-8000-000000000001');
select public.suits_record_funnel('account_active','20000000-0000-4000-8000-000000000001');
select public.suits_record_funnel('intro_started');
select public.suits_record_funnel('intro_skipped');
select public.suits_record_funnel('training_started');
select public.suits_record_funnel('training_completed');
do $$begin
 begin perform public.suits_dev_funnel();raise exception 'Unauthorised developer query passed';exception when insufficient_privilege then null;end;
 begin perform public.suits_record_funnel('arbitrary');raise exception 'Invalid stage accepted';exception when insufficient_privilege then null;end;
 if has_table_privilege(current_user,'suits_funnel_private.events','SELECT') then raise exception 'Raw events exposed';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin begin perform public.suits_record_funnel('account_active');raise exception 'Unverified user recorded';exception when insufficient_privilege then null;end;end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.suits_record_funnel('account_active','20000000-0000-4000-8000-000000000001');
do $$declare x jsonb:=public.suits_dev_funnel();begin
 if (x#>>'{prior,dayOneReturned}')::int<>1 or (x#>>'{prior,signups}')::int<>1 or x#>>'{prior,dayOneFinal}'<>'true' then raise exception 'Wrong D1 cohort %',x;end if;
end$$;
reset role;
do $$declare x jsonb:=suits_funnel_private.stats((now() at time zone 'America/Los_Angeles')::date);begin
 if (select count(*) from suits_funnel_private.attribution)<>1 then raise exception 'Wrong attribution or duplicate';end if;
 if (select count(*) from suits_funnel_private.events where user_id='10000000-0000-4000-8000-000000000001' and stage='account_active')<>1 then raise exception 'Duplicate event';end if;
 if has_function_privilege('anon','public.suits_record_funnel(text,uuid)','execute') then raise exception 'Anon can record';end if;
 if has_function_privilege('anon','public.suits_dev_funnel()','execute') then raise exception 'Anon can read';end if;
end$$;
rollback;
