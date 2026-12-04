alter table public.suits_pvp_matches
  add column if not exists p1_battle_seen timestamptz,
  add column if not exists p2_battle_seen timestamptz;

-- Called only by the Edge function, after it authenticates the player.
-- Keep the timeout decision and result under the same match lock as a move.
create or replace function public.suits_pvp_check_in(p_match uuid, p_user uuid, p_leave boolean)
returns setof public.suits_pvp_matches
language plpgsql
set search_path = ''
as $$
declare
  m public.suits_pvp_matches%rowtype;
  t timestamptz;
  deadline timestamptz;
  side integer;
  own_seen timestamptz;
  peer_seen timestamptz;
  reason text;
  victor integer;
begin
  select * into m from public.suits_pvp_matches
    where id=p_match and p_user in (p1,p2) for update;
  if not found then return; end if;
  if m.status <> 'active' then
    return next m;
    return;
  end if;
  t := pg_catalog.clock_timestamp();
  deadline := t - interval '60 seconds';
  side := case when m.p1=p_user then 0 else 1 end;
  own_seen := case side when 0 then m.p1_battle_seen else m.p2_battle_seen end;
  peer_seen := case side when 0 then m.p2_battle_seen else m.p1_battle_seen end;

  if p_leave then
    reason := 'forfeit';
    victor := 1-side;
  elsif own_seen > t - interval '20 seconds' and peer_seen <= deadline then
    reason := 'disconnect';
    victor := side;
  elsif own_seen is not null and peer_seen <= deadline then
    -- Neither was checking in continuously. Give the peer a fresh window instead of
    -- awarding a stale match to whoever happens to reconnect first.
    peer_seen := t;
  end if;

  if reason is not null then
    update public.suits_pvp_matches
      set status='finished', version=version+1, updated_at=t,
          state=state || jsonb_build_object('phase','end','winner',victor,'endReason',reason)
      where id=p_match returning * into m;
  else
    update public.suits_pvp_matches
      set p1_battle_seen=case side when 0 then t else peer_seen end,
          p2_battle_seen=case side when 1 then t else peer_seen end
      where id=p_match returning * into m;
  end if;
  return next m;
end;
$$;

revoke execute on function public.suits_pvp_check_in(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.suits_pvp_check_in(uuid,uuid,boolean) to service_role;
