create table suits_dev_private.match_replays (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 match_id uuid not null,
 received_at timestamptz not null default now(),
 receipt jsonb not null check (octet_length(receipt::text) <= 65536),
 unique (user_id,match_id)
);
create index replay_recent_idx on suits_dev_private.match_replays(received_at desc);
create table suits_dev_private.replay_flags (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check (kind in ('solo','pvp')),
 match_key text not null check (length(match_key) between 1 and 80),
 category text not null check (category in ('bug','balance','audio','ui','other')),
 note text not null check (length(note) between 3 and 500),
 client_build text,
 created_at timestamptz not null default now(),
 unique(user_id,kind,match_key)
);
create index replay_flags_recent_idx on suits_dev_private.replay_flags(created_at desc);
alter table suits_dev_private.match_replays enable row level security;
alter table suits_dev_private.replay_flags enable row level security;
revoke all on suits_dev_private.match_replays, suits_dev_private.replay_flags from public, anon, authenticated;

create function public.suits_dev_room_save_replay(p_user uuid,p_id uuid,p_receipt jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
begin
 if not exists(select 1 from public.suits_accounts a where a.user_id=p_user) then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,4075));
 if exists(select 1 from suits_dev_private.match_replays r where r.user_id=p_user and r.match_id=p_id)
   then return jsonb_build_object('saved',true); end if;
 if (select count(*) from suits_dev_private.match_replays r where r.user_id=p_user and r.received_at>now()-interval '1 day')>=100
   then return jsonb_build_object('error','limit'); end if;
 insert into suits_dev_private.match_replays(user_id,match_id,receipt) values(p_user,p_id,p_receipt);
 return jsonb_build_object('saved',true);
end
$$;

create function public.suits_dev_room_flag_replay(p_user uuid,p_kind text,p_key text,p_category text,p_note text,p_build text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare flag_id uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,4076));
 if p_kind='solo' then
  if not exists(select 1 from suits_dev_private.match_replays x where x.user_id=p_user and x.match_id::text=p_key)
   and not exists(select 1 from public.suits_matches x where x.user_id=p_user and x.match_id=p_key)
   then return null; end if;
 elsif p_kind='pvp' then
  if not exists(select 1 from public.suits_pvp_matches x where x.id=p_key::uuid and x.status='finished' and p_user in (x.p1,x.p2))
   then return null; end if;
 else return null;
 end if;
 if not exists(select 1 from suits_dev_private.replay_flags f where f.user_id=p_user and f.kind=p_kind and f.match_key=p_key)
    and (select count(*) from suits_dev_private.replay_flags f where f.user_id=p_user and f.created_at>now()-interval '1 day')>=10
   then return jsonb_build_object('error','limit'); end if;
 insert into suits_dev_private.replay_flags(user_id,kind,match_key,category,note,client_build)
 values(p_user,p_kind,p_key,p_category,p_note,p_build)
 on conflict(user_id,kind,match_key) do update set note=excluded.note,category=excluded.category,client_build=excluded.client_build
 returning id into flag_id;
 return jsonb_build_object('id',flag_id);
end
$$;

create function public.suits_dev_room_replays(p_user uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
with access as (select 1 where public.suits_dev_room_access(p_user)),
solo as (
 select 'solo' as kind,x.match_id as key,x.user_id,
  x.played_at as at,x.faction,x.opponent,x.version,x.outcome,false as detailed,
  (select m.display_name from suits_dev_private.members m where m.user_id=x.user_id) as tester
 from access,public.suits_matches x
 where not exists(select 1 from suits_dev_private.match_replays r where r.user_id=x.user_id and r.match_id::text=x.match_id)
 order by x.played_at desc limit 80
), traced as (
 select 'solo' as kind,x.match_id::text as key,x.user_id,x.received_at as at,
 x.receipt#>>'{factions,0}' as faction,x.receipt#>>'{factions,1}' as opponent,x.receipt->>'version' as version,
 case x.receipt->>'winner' when '0' then 'win' when '-1' then 'draw' else 'loss' end as outcome,
 true as detailed,
 (select m.display_name from suits_dev_private.members m where m.user_id=x.user_id) as tester
 from access,suits_dev_private.match_replays x order by x.received_at desc limit 80
), multiplayer as (
 select 'pvp' as kind,x.id::text as key,null::uuid as user_id,x.updated_at as at,
 x.state#>>'{players,0,faction}' as faction,x.state#>>'{players,1,faction}' as opponent,
 x.state#>>'{trace,version}' as version,
 case x.state->>'winner' when '0' then 'side 1' when '1' then 'side 2' when '-1' then 'draw' else 'unknown' end as outcome,
 (jsonb_typeof(x.state#>'{trace,events}')='array') is true as detailed,
 (select string_agg(m.display_name,' vs ' order by (m.user_id=x.p2)) from suits_dev_private.members m where m.user_id in(x.p1,x.p2)) as tester
 from access,public.suits_pvp_matches x where x.status='finished' order by x.updated_at desc limit 80
), all_rows as (
 select * from solo union all select * from traced union all select * from multiplayer
), picker as (
 select kind,key,at,faction,opponent,version,outcome,detailed,tester,
 case when user_id is null then null else md5(user_id::text||':'||key) end as token
 from all_rows order by at desc limit 160
)
select jsonb_build_object('matches',COALESCE((select jsonb_agg(to_jsonb(p) order by p.at desc) from picker p),'[]'::jsonb),
 'flags',COALESCE((select jsonb_agg(to_jsonb(y) order by y.created_at desc) from (
   select f.kind,f.match_key as key,f.category,f.note,f.client_build as version,f.created_at,
     case when f.kind='solo' then md5(f.user_id::text||':'||f.match_key) end as token,
     (select m.display_name from suits_dev_private.members m where f.user_id=m.user_id) as tester
   from suits_dev_private.replay_flags f order by created_at desc limit 50
 ) y),'[]'::jsonb))
from access
$$;

create function public.suits_dev_room_replay(p_user uuid,p_kind text,p_key text,p_token text)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare payload jsonb;
begin
 if not public.suits_dev_room_access(p_user) then return null; end if;
 if p_kind='solo' then
  select x.receipt into payload from suits_dev_private.match_replays x
    where x.match_id::text=p_key and md5(x.user_id::text||':'||p_key)=p_token;
  if payload is not null then return payload; end if;
  select jsonb_build_object('version',x.version,'mode',x.payload->>'mode','factions',jsonb_build_array(x.faction,x.opponent),
    'winner',case x.outcome when 'win' then 0 when 'loss' then 1 when 'draw' then -1 end,'difficulty',x.difficulty,'rounds',x.payload->'roundLog')
  into payload from public.suits_matches x where x.match_id=p_key and md5(x.user_id::text||':'||p_key)=p_token limit 1;
 elsif p_kind='pvp' then
  select jsonb_build_object('version',s#>>'{trace,version}','builds',s->'clientBuilds','mode',case when s->>'ranked'='true' then 'ranked' else 'social' end,
   'factions',jsonb_build_array(s#>>'{players,0,faction}',s#>>'{players,1,faction}'),
   'winner',s->'winner','rounds',s->'log','events',s#>'{trace,events}','startingHp',s#>'{cfg,life}','endReason',s->>'endReason',
   'durationMs',case when jsonb_typeof(s#>'{trace,startedAt}')='number' then greatest(0,extract(epoch from x.updated_at)*1000-(s#>>'{trace,startedAt}')::numeric) end)
  into payload from public.suits_pvp_matches x cross join lateral (select x.state s) a
  where x.id=p_key::uuid and x.status='finished';
 end if;
 return payload;
end
$$;

revoke all on function public.suits_dev_room_save_replay(uuid,uuid,jsonb), public.suits_dev_room_flag_replay(uuid,text,text,text,text,text),
 public.suits_dev_room_replays(uuid), public.suits_dev_room_replay(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.suits_dev_room_save_replay(uuid,uuid,jsonb), public.suits_dev_room_flag_replay(uuid,text,text,text,text,text),
 public.suits_dev_room_replays(uuid), public.suits_dev_room_replay(uuid,text,text,text) to service_role;
