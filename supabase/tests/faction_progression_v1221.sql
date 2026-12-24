-- Run ONLY against a fresh disposable PostgreSQL database as its test admin:
-- psql -v ON_ERROR_STOP=1 -f supabase/tests/faction_progression_v1221.sql
-- Minimal fixtures mirror the production receipt columns and authorization roles.
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table auth.users(id uuid primary key);
create table public.suits_profiles(user_id uuid primary key references auth.users, snapshot jsonb);
create table public.suits_matches(user_id uuid references auth.users,match_id text,faction text,played_at timestamptz,xp int,outcome text,rounds int,payload jsonb,primary key(user_id,match_id));
create table public.suits_online_rewards(user_id uuid references auth.users,match_id uuid,mode text,played_at timestamptz,faction text,xp int,payload jsonb,primary key(user_id,match_id));
create table public.suits_daily_awards(user_id uuid references auth.users,day date,faction text,xp int,primary key(user_id,day));
create schema suits_dev_private;
create table suits_dev_private.cp_playtest_grants(user_id uuid primary key);
create schema suits_collectibles_private;
create table public.suits_collectible_cards(faction text,edition smallint,serial int,card_position smallint,owner_user_id uuid,card_count smallint,original_signup_at timestamptz,awarded_at timestamptz,foil_positions smallint[],foil_awarded_at timestamptz,art_variant text,card_id text);
create table suits_collectibles_private.match_card_slots(mode text,match_id text,faction text,edition smallint,serial int,card_position smallint,owner_user_id uuid);
create function suits_collectibles_private.snapshot_cards(uuid,text,text,text,text) returns void language plpgsql as $$ begin null; end $$;
insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
insert into suits_profiles values ('00000000-0000-4000-8000-000000000001','{"xp":999999,"wins":999,"unlocks":{"Diamonds":["iron"]}}'),('00000000-0000-4000-8000-000000000002','{}'),('00000000-0000-4000-8000-000000000003','{}');
\ir ../migrations/20261224010000_faction_xp_progression.sql
-- A false profile balance is ignored; an existing earned unlock survives.
do $$ declare p jsonb; begin
 p:=public.suits_progression_for('00000000-0000-4000-8000-000000000001');
 assert (p->>'accountXp')::int=0 and (p->>'wins')::int=0 and (p->>'sessions')::int=0;
 assert p->'legacyUnlocks'->'Diamonds' ? 'iron';
 assert not (p->>'crystallineUnlocked')::boolean;
 assert not has_function_privilege('authenticated','public.suits_progression_for(uuid)','EXECUTE');
 assert has_function_privilege('service_role','public.suits_progression_for(uuid)','EXECUTE');
 assert not has_function_privilege('anon','public.suits_progression_status()','EXECUTE');
 assert not has_table_privilege('authenticated','suits_progression_private.highwater','SELECT');
end $$;
-- 3 separate complete sessions plus practice, forfeit, and abandoned results.
insert into suits_matches
select '00000000-0000-4000-8000-000000000001','c-'||s||'-'||m,'Verd',now()-interval '3 days'+s*interval '90 minutes'+m*interval '1 minute',1200,'win',2,'{"mode":"career","startingHp":15,"roundLog":[{}]}'
from generate_series(0,2) s cross join generate_series(0,2) m;
insert into suits_matches values
 ('00000000-0000-4000-8000-000000000001','training','Verd',now()-interval '1 day',99999,'win',2,'{"mode":"training","roundLog":[{}]}'),
 ('00000000-0000-4000-8000-000000000001','forfeit','Verd',now()-interval '1 day',99999,'win',2,'{"mode":"career","endReason":"forfeit","roundLog":[{}]}'),
 ('00000000-0000-4000-8000-000000000001','practice','Verd',now()-interval '1 day',99999,'win',2,'{"mode":"career","startingHp":50,"roundLog":[{}]}');
do $$ declare p jsonb; begin
 p:=public.suits_progression_for('00000000-0000-4000-8000-000000000001');
 assert (p->>'accountXp')::int=10800 and (p->'factionXp'->>'Verd')::int=10800;
 assert (p->>'wins')::int=9 and (p->>'sessions')::int=3 and not (p->>'crystallineUnlocked')::boolean;
end $$;
insert into suits_online_rewards select
 '00000000-0000-4000-8000-000000000001',('00000000-0000-4000-8000-'||lpad(m::text,12,'0'))::uuid,'warfare',now()-interval '1 day'+m*interval '1 minute','Diamonds',100,'{"outcome":"loss"}'
from generate_series(1,2) m;
do $$ begin
 assert not (public.suits_progression_for('00000000-0000-4000-8000-000000000001')->>'crystallineUnlocked')::boolean;
end $$;
insert into suits_online_rewards values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','tables',now()-interval '1 day'+interval '3 minutes','Diamonds',100,'{"outcome":"win"}');
insert into suits_daily_awards values('00000000-0000-4000-8000-000000000001',current_date,'Diamonds',250);
do $$ declare p jsonb; begin
 p:=public.suits_progression_for('00000000-0000-4000-8000-000000000001');
 assert (p->>'accountXp')::int=11350 and (p->'factionXp'->>'Diamonds')::int=550;
 assert (p->>'wins')::int=10 and (p->>'sessions')::int=4 and (p->>'crystallineUnlocked')::boolean;
end $$;
-- 35-win alternative with fewer than 10k XP, separated across 4 sessions.
insert into suits_matches select
 '00000000-0000-4000-8000-000000000002','w-'||n,'Boffin',now()-interval '4 days'+(n/9)*interval '90 minutes'+(n%9)*interval '1 minute',100,'win',1,'{"mode":"career","roundLog":[{}]}'
from generate_series(0,33) n;
do $$ begin
 assert not (public.suits_progression_for('00000000-0000-4000-8000-000000000002')->>'crystallineUnlocked')::boolean;
end $$;
insert into suits_matches values('00000000-0000-4000-8000-000000000002','w-34','Boffin',now()-interval '4 days'+3*interval '90 minutes'+7*interval '1 minute',100,'win',1,'{"mode":"career","roundLog":[{}]}');
do $$ declare p jsonb; begin
 p:=public.suits_progression_for('00000000-0000-4000-8000-000000000002');
 assert (p->>'accountXp')::int=3500 and (p->>'wins')::int=35 and (p->>'sessions')::int=4;
 assert (p->>'crystallineUnlocked')::boolean;
end $$;
-- A marathon does not count as multiple sessions regardless of XP.
insert into suits_matches select
 '00000000-0000-4000-8000-000000000003','marathon-'||n,'Afton Down',now()-interval '3 hours'+n*interval '1 minute',500,'win',1,'{"mode":"career","roundLog":[{}]}'
from generate_series(1,35) n;
do $$ declare p jsonb; begin
 p:=public.suits_progression_for('00000000-0000-4000-8000-000000000003');
 assert (p->>'accountXp')::int=17500 and (p->>'wins')::int=35 and (p->>'sessions')::int=1;
 assert not (p->>'crystallineUnlocked')::boolean;
end $$;
-- Saved progression cannot be revoked by ordinary history cleanup or an old snapshot.
update suits_profiles set snapshot='{"unlocks":{"Verd":["apex"]},"xp":0}' where user_id='00000000-0000-4000-8000-000000000001';
delete from suits_matches where user_id='00000000-0000-4000-8000-000000000001';
do $$ declare p jsonb; begin
 p:=public.suits_progression_for('00000000-0000-4000-8000-000000000001');
 assert (p->>'accountXp')::int=11350 and (p->>'sessions')::int=4 and (p->>'crystallineUnlocked')::boolean;
 assert p->'legacyUnlocks'->'Diamonds' ? 'iron';
 assert not p->'legacyUnlocks' ? 'Verd';
end $$;
-- Solo card match gate rejects locked faction even when requested directly.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$ begin
 begin
  perform public.suits_match_collectibles('career','00000000-0000-4000-8000-000000000011','Crystalline',null);
  raise exception 'Expected locked faction rejection';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select count(*) from public.suits_match_collectibles('career','00000000-0000-4000-8000-000000000011','Crystalline',null);
select 'FACTION PROGRESSION SQL ASSERTIONS PASSED' AS result;
