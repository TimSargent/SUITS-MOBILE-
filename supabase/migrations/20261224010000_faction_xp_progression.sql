-- STAGED: permanent XP eligibility and Crystalline progression. Do not apply
-- independently of the updated clients + Warfare/Tables functions.
create schema if not exists suits_progression_private;
revoke all on schema suits_progression_private from public, anon, authenticated;
create table suits_progression_private.legacy_unlocks (
 user_id uuid primary key references auth.users(id) on delete cascade,
 abilities jsonb not null default '{}'::jsonb check(jsonb_typeof(abilities)='object')
);
create table suits_progression_private.crystalline_unlocks (
 user_id uuid primary key references auth.users(id) on delete cascade,
 unlocked_at timestamptz not null default now()
);
create table suits_progression_private.highwater (
 user_id uuid primary key references auth.users(id) on delete cascade,
 account_xp bigint not null, faction_xp jsonb not null, wins bigint not null, sessions bigint not null
);
alter table suits_progression_private.highwater enable row level security;
alter table suits_progression_private.legacy_unlocks enable row level security;
alter table suits_progression_private.crystalline_unlocks enable row level security;
revoke all on suits_progression_private.legacy_unlocks,suits_progression_private.crystalline_unlocks,suits_progression_private.highwater from public,anon,authenticated;
-- Preserve only the unlock IDs already recorded at migration time. Subsequent
-- editable client snapshots cannot grant a new legacy entitlement.
insert into suits_progression_private.legacy_unlocks(user_id,abilities)
 select user_id,snapshot->'unlocks' from public.suits_profiles
 where jsonb_typeof(snapshot->'unlocks')='object'
 on conflict(user_id) do nothing;

create or replace function suits_progression_private.status_for(p_user uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_account_xp bigint; v_faction_xp jsonb; v_wins bigint; v_sessions bigint; earned boolean; legacy jsonb; founder boolean;
begin
 if p_user is null then raise exception 'Not signed in' using errcode='42501'; end if;
 -- Use persisted match receipts, NOT user-editable XP or victory totals in the profile.
 -- Legacy positive-XP standard career receipts count. Competitive/practice/training
 -- and unfinished/zero-XP receipts are excluded. Online reward rows are settled by
 -- the existing server ledger (one per player per match).
 with matches as (
  select faction,played_at,xp,outcome,'career:'||match_id as match_key
   from public.suits_matches
   where user_id=p_user and xp>0 and payload->>'mode'='career'
    and outcome in ('win','loss','draw') and rounds between 1 and 5
    and coalesce(payload->>'startingHp','15')='15'
    and lower(coalesce(payload->>'endReason','')) not in ('forfeit','inactivity','timeout','abandoned','disconnect')
    and case when jsonb_typeof(payload->'roundLog')='array' then jsonb_array_length(payload->'roundLog')>0 else false end
    and played_at<=now()+interval '5 minutes'
  union all
  select faction,played_at,xp,payload->>'outcome',mode||':'||match_id::text
   from public.suits_online_rewards
   where user_id=p_user and xp>0 and mode in ('warfare','tables')
    and payload->>'outcome' in ('win','loss','draw')
    and lower(coalesce(payload->>'endReason','')) not in ('forfeit','inactivity','timeout','abandoned','disconnect')
    and played_at<=now()+interval '5 minutes'
 ), xp_awards as (
  select faction,xp from matches
  union all select faction,xp from public.suits_daily_awards where user_id=p_user
 ), by_faction as (
  select faction,sum(xp) xp from xp_awards where faction is not null group by faction
 ), gaps as (
  select played_at,match_key,lag(played_at) over(order by played_at,match_key) previous from matches
 ), numbered as (
  select sum(case when previous is null or played_at-previous>=interval '30 minutes' then 1 else 0 end)
   over(order by played_at, match_key rows unbounded preceding) session_no from gaps
 ), qualifying as (
  select session_no from numbered group by session_no having count(*)>=3
 )
 select coalesce((select sum(xp) from xp_awards),0),
  coalesce((select jsonb_object_agg(faction,xp) from by_faction),'{}'::jsonb),
  (select count(*) from matches where outcome='win'),
  (select count(*) from qualifying)
 into v_account_xp,v_faction_xp,v_wins,v_sessions;
 -- A restore, stale device, or ordinary history cleanup may not revoke an
 -- ability that was already earned. Use maxima, never add the same XP twice.
 insert into suits_progression_private.highwater as h(user_id,account_xp,faction_xp,wins,sessions)
 values(p_user,v_account_xp,v_faction_xp,v_wins,v_sessions)
 on conflict(user_id) do update set
  account_xp=greatest(h.account_xp,excluded.account_xp),
  faction_xp=(select coalesce(jsonb_object_agg(key,amount),'{}'::jsonb) from (
   select key,max(value::bigint) amount from (
    select key,value from jsonb_each_text(h.faction_xp)
    union all select key,value from jsonb_each_text(excluded.faction_xp)
   ) all_faction_xp group by key
  ) merged),
  wins=greatest(h.wins,excluded.wins),sessions=greatest(h.sessions,excluded.sessions)
 returning h.account_xp,h.faction_xp,h.wins,h.sessions into v_account_xp,v_faction_xp,v_wins,v_sessions;
 if (v_account_xp>=10000 or v_wins>=35) and v_sessions>=4 then
  insert into suits_progression_private.crystalline_unlocks(user_id) values(p_user) on conflict(user_id) do nothing;
 end if;
 select exists(select 1 from suits_progression_private.crystalline_unlocks where user_id=p_user) into earned;
 select abilities into legacy from suits_progression_private.legacy_unlocks where user_id=p_user;
 select exists(select 1 from suits_dev_private.cp_playtest_grants where user_id=p_user) into founder;
 return jsonb_build_object('accountXp',v_account_xp,'factionXp',v_faction_xp,'wins',v_wins,'sessions',v_sessions,
  'crystallineUnlocked',earned,'legacyUnlocks',coalesce(legacy,'{}'::jsonb),'founderCpPlaytest',founder);
end $$;
revoke all on function suits_progression_private.status_for(uuid) from public,anon,authenticated,service_role;
-- Capture existing player eligibility once, including historical sessions.
do $$ declare player record; begin
 for player in select user_id from public.suits_profiles loop
  perform suits_progression_private.status_for(player.user_id);
 end loop;
end $$;
-- Receipt deletion is allowed by the historical profile policy; preserve an
-- earned milestone before a deliberate cleanup. Account deletion remains valid.
create or replace function suits_progression_private.before_receipt_delete()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from auth.users where id=old.user_id) then
  perform suits_progression_private.status_for(old.user_id);
 end if;
 return old;
end $$;
revoke all on function suits_progression_private.before_receipt_delete() from public,anon,authenticated;
create trigger suits_preserve_progression_before_solo_delete
 before delete on public.suits_matches for each row execute function suits_progression_private.before_receipt_delete();

-- Self-only endpoint for the authenticated clients.
create or replace function public.suits_progression_status()
returns jsonb language sql security definer set search_path='' as $$
 select suits_progression_private.status_for(auth.uid());
$$;
revoke all on function public.suits_progression_status() from public,anon,authenticated;
grant execute on function public.suits_progression_status() to authenticated;
-- Only the trusted online functions may read another player's status.
create or replace function public.suits_progression_for(p_user uuid)
returns jsonb language sql security definer set search_path='' as $$
 select suits_progression_private.status_for(p_user);
$$;
revoke all on function public.suits_progression_for(uuid) from public,anon,authenticated;
grant execute on function public.suits_progression_for(uuid) to service_role;

-- Preserve the existing card inspection/trade permissions. The only new check
-- here is when a player requests a solo match snapshot with Crystalline.
create or replace function public.suits_match_collectibles(p_mode text,p_match_id text,p_faction text default null,p_loadout_id text default null)
returns setof public.suits_collectible_cards language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'Not signed in';end if;
 if p_mode in ('career','competitive','practice') and p_faction is not null and p_match_id ~ '^[0-9a-f-]{36}$' then
  if p_faction='Crystalline' and not coalesce((suits_progression_private.status_for(u)->>'crystallineUnlocked')::boolean,false) then
   raise exception 'Crystalline is locked: earn 10,000 XP or 35 wins and complete 4 qualifying sessions' using errcode='42501';
  end if;
  perform suits_collectibles_private.snapshot_cards(u,p_mode,p_match_id,p_faction,p_loadout_id);
 end if;
 return query select c.faction,c.edition,c.serial,c.card_position,s.owner_user_id,c.card_count,c.original_signup_at,c.awarded_at,c.foil_positions,c.foil_awarded_at,c.art_variant,c.card_id
 from suits_collectibles_private.match_card_slots s join public.suits_collectible_cards c using(faction,edition,serial,card_position) where s.mode=p_mode and s.match_id=p_match_id and s.owner_user_id=u order by c.card_position;
end $$;
revoke all on function public.suits_match_collectibles(text,text,text,text) from public,anon,authenticated;
grant execute on function public.suits_match_collectibles(text,text,text,text) to authenticated;
