create function public.suits_dev_room_player_metrics(p_user uuid,p_name text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare at_row integer;
declare picked_name text;
declare result jsonb;
declare counts jsonb;
begin
 if not public.suits_dev_room_access(p_user) then return null; end if;
 if p_name is not null and char_length(p_name) between 1 and 40 then
   with ranked as (
     select a.user_id,a.screen_name,row_number() over(order by lower(a.screen_name),a.user_id)-1 as row_offset
     from public.suits_accounts a
   )
   select r.row_offset,r.screen_name into at_row,picked_name
   from ranked r left join suits_dev_private.members m on m.user_id=r.user_id
   where lower(r.screen_name)=lower(trim(p_name)) or lower(m.display_name)=lower(trim(p_name))
   order by (lower(r.screen_name)=lower(trim(p_name))) desc,r.row_offset limit 1;
   if at_row is not null then
     result:=public.suits_dev_room_player_snapshots(p_user,at_row)->'players'->0;
   end if;
 end if;
 select jsonb_build_object('reported',count(*),'musicOn',count(*) filter(where music),
    'musicOff',count(*) filter(where not music),'sfxOn',count(*) filter(where sfx),
    'sfxOff',count(*) filter(where not sfx),'autoDebrief',count(*) filter(where debrief='auto'),
    'manualDebrief',count(*) filter(where debrief='manual'))
 into counts from suits_dev_private.player_settings;
 return counts||jsonb_build_object('total',(select count(*) from public.suits_accounts),'player',result);
end $$;
revoke execute on function public.suits_dev_room_player_metrics(uuid,text) from public, anon, authenticated;
grant execute on function public.suits_dev_room_player_metrics(uuid,text) to service_role;
