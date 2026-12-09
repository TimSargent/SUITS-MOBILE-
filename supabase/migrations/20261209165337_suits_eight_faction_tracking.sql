alter table public.suits_matches
 drop constraint suits_matches_faction_check,
 drop constraint suits_matches_opponent_check,
 add constraint suits_matches_faction_check check (faction in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator','Mimics','Crystalline')),
 add constraint suits_matches_opponent_check check (opponent in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator','Mimics','Crystalline'));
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
  'soloByFaction',(select jsonb_agg(to_jsonb(f) order by f.matches desc,f.faction) from (
    select names.faction,count(s.match_id) matches,count(s.match_id) filter(where s.outcome='win') wins,
    count(s.match_id) filter(where s.outcome='loss') losses,count(s.match_id) filter(where s.outcome='draw') draws
    from unnest(array['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator','Mimics','Crystalline']) names(faction)
    left join public.suits_matches s on s.faction=names.faction group by names.faction) f),
  'soloBySide',(select jsonb_agg(to_jsonb(f) order by f.side) from (
    select names.side,count(s.match_id) matches,count(s.match_id) filter(where s.outcome='win') wins,
    count(s.match_id) filter(where s.outcome='loss') losses,count(s.match_id) filter(where s.outcome='draw') draws
    from unnest(array['Human','Alien']) names(side) left join public.suits_matches s on
    names.side=case when s.faction in ('Diamonds','Verd','Afton Down','Boffin') then 'Human' else 'Alien' end group by names.side) f),
  'soloBySideMatchup',(select jsonb_agg(to_jsonb(f) order by f.side,f.enemy) from (
    select a.side,b.side enemy,count(s.match_id) matches,count(s.match_id) filter(where s.outcome='win') wins,
    count(s.match_id) filter(where s.outcome='loss') losses,count(s.match_id) filter(where s.outcome='draw') draws
    from unnest(array['Human','Alien']) a(side) cross join unnest(array['Human','Alien']) b(side)
    left join public.suits_matches s on a.side=case when s.faction in ('Diamonds','Verd','Afton Down','Boffin') then 'Human' else 'Alien' end
    and b.side=case when s.opponent in ('Diamonds','Verd','Afton Down','Boffin') then 'Human' else 'Alien' end group by a.side,b.side) f),
  'soloByMatchup',(select coalesce(jsonb_agg(to_jsonb(f) order by f.faction,f.opponent),'[]'::jsonb) from (
    select faction,opponent,count(*) matches,count(*) filter(where outcome='win') wins,
    count(*) filter(where outcome='loss') losses,count(*) filter(where outcome='draw') draws from public.suits_matches group by faction,opponent) f),
  'founders',(select coalesce(jsonb_agg(jsonb_build_object('name',m.display_name,
    'soloMatches',(select count(*) from public.suits_matches s where s.user_id=m.user_id),
    'multiplayerResults',(select count(*) from battle b where m.user_id in (b.p1,b.p2))) order by m.display_name),'[]'::jsonb)
    from suits_dev_private.members m)
) from permitted
$$;


