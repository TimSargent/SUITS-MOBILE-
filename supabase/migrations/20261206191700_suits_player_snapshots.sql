create table suits_dev_private.player_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  music boolean not null,
  sfx boolean not null,
  debrief text not null check (debrief in ('manual','auto')),
  build text not null check (build ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  reported_at timestamptz not null default now()
);
alter table suits_dev_private.player_settings enable row level security;
revoke all on suits_dev_private.player_settings from public, anon, authenticated;

create function public.suits_dev_room_record_player_settings(
 p_user uuid,p_share boolean,p_music boolean,p_sfx boolean,p_debrief text,p_build text
) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.suits_accounts a where a.user_id=p_user) then return false; end if;
 if p_share is false then
   delete from suits_dev_private.player_settings where user_id=p_user;
   return true;
 end if;
 if p_share is not true or p_music is null or p_sfx is null or p_debrief not in ('manual','auto') or p_debrief is null
 or p_build is null or p_build !~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$' then return false; end if;
 insert into suits_dev_private.player_settings as old (user_id,music,sfx,debrief,build)
 values (p_user,p_music,p_sfx,p_debrief,p_build)
 on conflict (user_id) do update set music=excluded.music,sfx=excluded.sfx,debrief=excluded.debrief,
 build=excluded.build,reported_at=now()
 where (old.music,old.sfx,old.debrief,old.build) is distinct from (excluded.music,excluded.sfx,excluded.debrief,excluded.build)
    or old.reported_at<now()-interval '1 hour';
 return true;
end $$;

create function public.suits_dev_room_player_snapshots(p_user uuid,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare payload jsonb;
begin
 if not public.suits_dev_room_access(p_user) then return null; end if;
 with page as (
   select a.user_id,a.screen_name
   from public.suits_accounts a
   order by lower(a.screen_name),a.user_id
   limit 50 offset greatest(0,coalesce(p_offset,0))
 ), rows as (
   select a.user_id, a.screen_name,
     jsonb_build_object('name',a.screen_name,'solo',solo.matches,'wins',solo.wins,
       'losses',solo.losses,'draws',solo.draws,'pvp',pvp.matches,'pvpWins',pvp.wins,
       'xp',case when jsonb_typeof(prof.snapshot->'xp')='number' then prof.snapshot->'xp' end,'favorite',fav.faction,
       'lastMatch',greatest(solo.last_match,pvp.last_match),
       'settings',case when cfg.user_id is not null then jsonb_build_object(
         'music',cfg.music,'sfx',cfg.sfx,'debrief',cfg.debrief,'build',cfg.build,'reportedAt',cfg.reported_at) end) AS item
   from page a
   left join suits_dev_private.player_settings cfg on cfg.user_id=a.user_id
   left join public.suits_profiles prof on prof.user_id=a.user_id
   cross join lateral (
     select count(*) matches,count(*) filter(where x.outcome='win') wins,
       count(*) filter(where x.outcome='loss') losses,count(*) filter(where x.outcome='draw') draws,max(x.received_at) last_match
     from public.suits_matches x where x.user_id=a.user_id
   ) solo
   cross join lateral (
     select count(*) matches,max(x.updated_at) last_match,
       count(*) filter(where (x.p1=a.user_id and x.state->>'winner'='0') or (x.p2=a.user_id and x.state->>'winner'='1')) wins
     from public.suits_pvp_matches x where x.status='finished' and (x.p1=a.user_id or x.p2=a.user_id)
   ) pvp
   left join lateral (
     select x.faction from public.suits_matches x where x.user_id=a.user_id
     group by x.faction order by count(*) desc,max(x.received_at) desc,x.faction limit 1
   ) fav on true
 )
 select jsonb_build_object('asOf',now(),'total',(select count(*) from public.suits_accounts),
   'musicOn',(select count(*) from suits_dev_private.player_settings where music),
   'musicOff',(select count(*) from suits_dev_private.player_settings where not music),
   'players',coalesce((select jsonb_agg(item order by lower(screen_name),user_id) from rows),'[]'::jsonb))
 into payload;
 return payload;
end $$;
revoke execute on function public.suits_dev_room_record_player_settings(uuid,boolean,boolean,boolean,text,text),
 public.suits_dev_room_player_snapshots(uuid,integer) from public, anon, authenticated;
grant execute on function public.suits_dev_room_record_player_settings(uuid,boolean,boolean,boolean,text,text),
 public.suits_dev_room_player_snapshots(uuid,integer) to service_role;
