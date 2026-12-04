-- Allow existing solo progression and match logging for the fifth playable faction.
-- The opponent checks and PvP faction rules do not change.
alter table public.suits_matches
  drop constraint suits_matches_faction_check,
  add constraint suits_matches_faction_check check (
    faction in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective')
  );

-- All stored player factions are already constrained by the match table.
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
    group by faction) f),
  'founders',(select coalesce(jsonb_agg(jsonb_build_object('name',m.display_name,
    'soloMatches',(select count(*) from public.suits_matches s where s.user_id=m.user_id),
    'multiplayerResults',(select count(*) from battle b where m.user_id in (b.p1,b.p2))) order by m.display_name),'[]'::jsonb)
    from suits_dev_private.members m)
) from permitted
$$;

