create schema if not exists suits_dev_private;
revoke all on schema suits_dev_private from public, anon, authenticated;
create table if not exists suits_dev_private.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40)
);
create table if not exists suits_dev_private.knowledge (
  source text primary key,
  excerpt text not null check (char_length(excerpt) between 1 and 6000)
);
create table if not exists suits_dev_private.chat_budget (
  user_id uuid primary key references suits_dev_private.members(user_id) on delete cascade,
  day date not null,
  turns integer not null check (turns between 1 and 25)
);
alter table suits_dev_private.members enable row level security;
alter table suits_dev_private.knowledge enable row level security;
alter table suits_dev_private.chat_budget enable row level security;

create or replace function public.suits_dev_room_access(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from suits_dev_private.members where user_id=p_user) $$;

create or replace function public.suits_dev_room_stats(p_user uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
with permitted as (select 1 where public.suits_dev_room_access(p_user)),
battle as (
  select state, p1, p2 from public.suits_pvp_matches where status='finished'
),
r as (
  select j.value as round
  from permitted, public.suits_matches s
  cross join lateral pg_catalog.jsonb_array_elements(case when jsonb_typeof(s.payload->'roundLog')='array' then s.payload->'roundLog' else '[]'::jsonb end) j
  where s.received_at >= '2026-12-04 15:50:56+00'
  union all
  select j.value from permitted, battle
  cross join lateral pg_catalog.jsonb_array_elements(case when jsonb_typeof(state->'log')='array' then state->'log' else '[]'::jsonb end) j
  where state#>>'{cfg,smallStraight}'='true'
),
combo as (
  select round, side from r cross join (values (0),(1)) p(side)
  where round->'details'->side->'smallStraight'='10'::jsonb
),
stats as (
  select count(*) as awards, count(*) filter (where
    case when jsonb_typeof(round->'scores'->side)='number' and jsonb_typeof(round->'scores'->(1-side))='number'
      then (round->'scores'->>side)::numeric > (round->'scores'->>(1-side))::numeric else false end
  ) as round_wins from combo
)
select jsonb_build_object(
  'asOf',now(),
  'verifiedAccounts',(select count(*) from auth.users where email_confirmed_at is not null and not is_anonymous),
  'claimedNames',(select count(*) from public.suits_accounts),
  'soloMatches',(select count(*) from public.suits_matches),
  'soloLast7Days',(select count(*) from public.suits_matches where received_at>=now()-interval '7 days'),
  'multiplayerResults',(select count(*) from battle),
  'multiplayerForfeits',(select count(*) from battle where state->>'endReason' in ('forfeit','disconnect')),
  'smallStraightAwards',(select awards from stats),
  'smallStraightRoundWins',(select round_wins from stats),
  'soloByFaction',(select coalesce(jsonb_agg(to_jsonb(f) order by f.matches desc, f.faction),'[]'::jsonb)
    from (select faction,count(*) matches,count(*) filter(where outcome='win') wins from public.suits_matches
    where faction in ('Diamonds','Verd','Afton Down','Boffin') group by faction) f),
  'founders',(select coalesce(jsonb_agg(jsonb_build_object('name',m.display_name,
    'soloMatches',(select count(*) from public.suits_matches s where s.user_id=m.user_id),
    'multiplayerResults',(select count(*) from battle b where m.user_id in (b.p1,b.p2))) order by m.display_name),'[]'::jsonb)
    from suits_dev_private.members m)
) from permitted
$$;

create or replace function public.suits_dev_room_knowledge(p_user uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$ select coalesce(jsonb_agg(jsonb_build_object('source',source,'excerpt',excerpt) order by source),'[]'::jsonb)
  from suits_dev_private.knowledge where public.suits_dev_room_access(p_user) $$;

create or replace function public.suits_dev_room_take_turn(p_user uuid)
returns boolean language sql security definer set search_path = ''
as $$
with requested as (
  insert into suits_dev_private.chat_budget as q(user_id,day,turns)
  select p_user, (now() at time zone 'UTC')::date, 1
  where public.suits_dev_room_access(p_user)
  on conflict (user_id) do update set day=excluded.day,
    turns=case when q.day=excluded.day then q.turns+1 else 1 end
  where q.day<>excluded.day or q.turns<25
  returning 1
)
select exists(select 1 from requested)
$$;

revoke execute on function public.suits_dev_room_access(uuid),public.suits_dev_room_stats(uuid),public.suits_dev_room_knowledge(uuid),public.suits_dev_room_take_turn(uuid) from public, anon, authenticated;
grant execute on function public.suits_dev_room_access(uuid),public.suits_dev_room_stats(uuid),public.suits_dev_room_knowledge(uuid),public.suits_dev_room_take_turn(uuid) to service_role;
