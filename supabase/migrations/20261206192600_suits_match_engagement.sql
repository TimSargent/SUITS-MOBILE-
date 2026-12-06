create table suits_dev_private.solo_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  match_id uuid not null,
  mode text not null check (mode in ('career','competitive','practice')),
  build text not null check (build ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  started_at timestamptz not null,
  received_at timestamptz not null default now(),
  progress_at timestamptz not null default now(),
  stage integer not null check (stage between 0 and 3),
  left_early boolean not null default false,
  primary key(user_id,match_id)
);
alter table suits_dev_private.solo_attempts enable row level security;
revoke all on suits_dev_private.solo_attempts from public,anon,authenticated;

create function public.suits_dev_room_record_solo_attempt(p_user uuid,p_match uuid,p_mode text,p_build text,
 p_started timestamptz,p_stage integer,p_left boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_match is null or p_started is null or p_started<now()-interval '30 days' or p_started>now()+interval '5 minutes'
 or p_mode is null or p_mode not in ('career','competitive','practice')
 or p_build is null or p_build !~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$'
 or p_stage is null or p_stage not between 0 and 3 or p_left is null then return false; end if;
 if not exists(select 1 from public.suits_accounts a where a.user_id=p_user) then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,4082));
 if not exists(select 1 from suits_dev_private.solo_attempts a where a.user_id=p_user and a.match_id=p_match)
 and (select count(*) from suits_dev_private.solo_attempts a where a.user_id=p_user and a.received_at>now()-interval '1 day')>=200
 then return false; end if;
 insert into suits_dev_private.solo_attempts as a(user_id,match_id,mode,build,started_at,stage,left_early)
 values (p_user,p_match,p_mode,p_build,least(p_started,now()),p_stage,p_left and p_stage<3)
 on conflict(user_id,match_id) do update
 set stage=greatest(a.stage,excluded.stage),
     left_early=greatest(a.stage,excluded.stage)<3 and (a.left_early or excluded.left_early),
     progress_at=now()
 where excluded.stage>a.stage or (excluded.left_early and not a.left_early and a.stage<3);
 return true;
end $$;

create function public.suits_dev_room_engagement(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare payload jsonb;
begin
 if not public.suits_dev_room_access(p_user) then return null; end if;
 with new_accounts as (select user_id from public.suits_accounts where created_at>=now()-interval '7 days'),
 pvp as (select p1,p2,state from public.suits_pvp_matches where status='finished'),
 solo_finished as (
   select user_id,match_id from public.suits_matches
   union select user_id,match_id::text from suits_dev_private.match_replays
   union select user_id,match_id::text from suits_dev_private.solo_attempts where stage=3
 ),
 completed_players as (
   select user_id from solo_finished
   union select p1 from pvp where coalesce(state->>'endReason','') not in ('forfeit','disconnect')
   union select p2 from pvp where coalesce(state->>'endReason','') not in ('forfeit','disconnect')
 ),
 first_attempts as (
   select distinct on(a.user_id) a.*,(f.match_id is not null) finished
   from new_accounts n join suits_dev_private.solo_attempts a using(user_id)
   left join solo_finished f on f.user_id=a.user_id and f.match_id=a.match_id::text
   order by a.user_id,a.started_at,a.match_id
 ),
 durations as (
   select receipt->>'mode' mode,(receipt->>'durationMs')::numeric/1000 seconds
   from suits_dev_private.match_replays
   where jsonb_typeof(receipt->'durationMs')='number' and (receipt->>'durationMs')::numeric>0
   union all
   select case when p.state->'ranked'='true'::jsonb then 'ranked' else 'social' end,
      (e->>'ms')::numeric/1000
   from pvp p cross join lateral jsonb_array_elements(
     case when jsonb_typeof(p.state#>'{trace,events}')='array' then p.state#>'{trace,events}' else '[]'::jsonb end) e
   where e->>'kind'='match-end' and jsonb_typeof(e->'ms')='number' and (e->>'ms')::numeric>0
     and coalesce(p.state->>'endReason','') not in ('forfeit','disconnect')
 ),
 by_mode as (
   select mode,count(*) as samples,round(avg(seconds)) as mean,
    round((percentile_cont(.5) within group(order by seconds))::numeric) as median
   from durations group by mode
 )
 select jsonb_build_object('asOf',now(),'trackingSince','2026-12-06T19:26:00Z','cohortDays',7,
   'newPlayers',(select count(*) from new_accounts),
   'newFinished',(select count(*) from new_accounts join completed_players using(user_id)),
   'repeatSolo',(select count(*) from (select user_id from solo_finished group by user_id having count(*)>=2) repeat),
   'firstSolo',(select jsonb_build_object('starts',count(*),'firstCard',count(*) filter(where stage>=1 or finished),
    'firstRound',count(*) filter(where stage>=2 or finished),'finished',count(*) filter(where finished),
    'left',count(*) filter(where not finished and left_early),
    'inactive',count(*) filter(where not finished and not left_early and progress_at<=now()-interval '30 minutes'),
    'recent',count(*) filter(where not finished and not left_early and progress_at>now()-interval '30 minutes')) from first_attempts),
   'timed',(select coalesce(jsonb_agg(to_jsonb(b) order by mode),'[]'::jsonb) from by_mode b))
 into payload;
 return payload;
end $$;
revoke execute on function public.suits_dev_room_record_solo_attempt(uuid,uuid,text,text,timestamptz,integer,boolean),
 public.suits_dev_room_engagement(uuid) from public,anon,authenticated;
grant execute on function public.suits_dev_room_record_solo_attempt(uuid,uuid,text,text,timestamptz,integer,boolean),
 public.suits_dev_room_engagement(uuid) to service_role;
