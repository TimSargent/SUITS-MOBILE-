-- Tables lobby foundation. Isolated from existing 1v1 data. Not a production rollout.
begin;
create schema if not exists suits_tables_private;
revoke all on schema suits_tables_private from public, anon, authenticated;
grant usage on schema suits_tables_private to authenticated;
create table suits_tables_private.rooms (
 id uuid primary key default gen_random_uuid(),
 host uuid not null references auth.users(id) on delete cascade,
 name text not null check(char_length(name) between 1 and 60),
 capacity int not null check(capacity between 2 and 5),
 starting_hp int not null check(starting_hp between 1 and 100),
 status text not null default 'lobby' check(status in ('lobby','locked')),
 public_join boolean not null default false,
 created_at timestamptz not null default now()
);
create table suits_tables_private.seats (
 room uuid not null references suits_tables_private.rooms(id) on delete cascade,
 player uuid primary key references auth.users(id) on delete cascade,
 faction text,
 ready boolean not null default false,
 joined_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now()
);
-- Raw hands, decks and secret targets are never readable by clients.
create table public.suits_table_matches (
 id uuid primary key default gen_random_uuid(),
 room uuid not null unique references suits_tables_private.rooms(id) on delete cascade,
 version int not null default 0 check(version>=0),
 status text not null check(status in ('active','finished')),
 state jsonb not null,
 updated_at timestamptz not null default now()
);
alter table public.suits_table_matches enable row level security;
revoke all on public.suits_table_matches from public,anon,authenticated;
grant select,insert,update,delete on public.suits_table_matches to service_role;
create table suits_tables_private.invites (
 room uuid not null references suits_tables_private.rooms(id) on delete cascade,
 player uuid not null references auth.users(id) on delete cascade,
 expires_at timestamptz not null,
 primary key(room,player)
);
alter table suits_tables_private.rooms enable row level security;
alter table suits_tables_private.seats enable row level security;
alter table suits_tables_private.invites enable row level security;
revoke all on all tables in schema suits_tables_private from public, anon, authenticated;

create function suits_tables_private.lobby(b jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid();
 act text := b->>'action';
 room_id uuid;
 target_id uuid;
 f text;
 rec suits_tables_private.rooms%rowtype;
 n int;
begin
 if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null and not is_anonymous)
    or not exists(select 1 from public.suits_accounts where user_id=u) then
   raise exception 'Verified SUITS account required';
 end if;
 -- Serializes joins, leaves and host starts; unique seat prevents double seating.
 perform pg_catalog.pg_advisory_xact_lock(831401);
 delete from suits_tables_private.invites where expires_at<=now();
 select room into room_id from suits_tables_private.seats where player=u;
 -- Refresh only the authenticated caller's seat; invitations do not count as seats.
 update suits_tables_private.seats set last_seen_at=now() where player=u;
 if act='create' then
   if room_id is not null then raise exception 'Leave your current table first'; end if;
   insert into suits_tables_private.rooms(host,name,capacity,starting_hp,public_join)
   values(u,coalesce(nullif(trim(b->>'name'),''),(select screen_name from public.suits_accounts where user_id=u)||'''s Table'),coalesce((b->>'capacity')::int,5),coalesce((b->>'hp')::int,15),coalesce((b->>'public')::boolean,false))
   returning id into room_id;
   insert into suits_tables_private.seats(room,player) values(room_id,u);
 elsif act='join' then
   if room_id is not null then raise exception 'Leave your current table first'; end if;
   room_id := (b->>'room')::uuid;
   select * into rec from suits_tables_private.rooms where id=room_id;
   if not found or rec.status<>'lobby' then raise exception 'Table unavailable'; end if;
   if not rec.public_join and not exists(select 1 from suits_tables_private.invites where room=room_id and player=u) then raise exception 'Invitation required'; end if;
   select count(*) into n from suits_tables_private.seats where room=room_id;
   if n>=rec.capacity then raise exception 'Table full'; end if;
   insert into suits_tables_private.seats(room,player) values(room_id,u);
   delete from suits_tables_private.invites where player=u;
 elsif act='decline' then
   delete from suits_tables_private.invites where room=(b->>'room')::uuid and player=u;
 elsif act in ('invite','cancel-invite','kick','configure','ready','leave','close','lock','reopen') then
   if room_id is null then raise exception 'Join a table first'; end if;
   select * into rec from suits_tables_private.rooms where id=room_id;
   if act not in ('ready','leave') and rec.host<>u then raise exception 'Host only'; end if;
   if rec.status<>'lobby' and act not in ('reopen','close','leave') then raise exception 'Table locked'; end if;
   if rec.status='locked' and exists(select 1 from public.suits_table_matches m where m.room=room_id and m.status='active') then raise exception 'Match in progress'; end if;
   if act='invite' then
     target_id := (b->>'player')::uuid;
     if target_id=u or exists(select 1 from suits_tables_private.seats where player=target_id)
       or not exists(select 1 from public.suits_pvp_presence where user_id=target_id and seen_at>=now()-interval '45 seconds')
       or not exists(select 1 from public.suits_accounts where user_id=target_id) then raise exception 'Player unavailable'; end if;
     insert into suits_tables_private.invites(room,player,expires_at) values(room_id,target_id,now()+interval '60 seconds')
     on conflict(room,player) do update set expires_at=excluded.expires_at;
   elsif act='cancel-invite' then
     delete from suits_tables_private.invites where room=room_id and player=(b->>'player')::uuid;
   elsif act='kick' then
     target_id := (b->>'player')::uuid;
     if target_id=u then raise exception 'Host must leave instead'; end if;
     if not exists(select 1 from suits_tables_private.seats where room=room_id and player=target_id) then raise exception 'Player is no longer seated'; end if;
     delete from suits_tables_private.seats where room=room_id and player=target_id;
     delete from suits_tables_private.invites where room=room_id and player=target_id;
   elsif act='configure' then
     select count(*) into n from suits_tables_private.seats where room=room_id;
     if coalesce((b->>'capacity')::int,rec.capacity)<n then raise exception 'Capacity below occupied seats'; end if;
     update suits_tables_private.rooms set name=coalesce(b->>'name',rec.name),capacity=coalesce((b->>'capacity')::int,rec.capacity),starting_hp=coalesce((b->>'hp')::int,rec.starting_hp),public_join=coalesce((b->>'public')::boolean,rec.public_join) where id=room_id;
     update suits_tables_private.seats set ready=false where room=room_id;
   elsif act='ready' then
     f := b->>'faction';
     if f is null or f not in ('Diamonds','Verd','Afton Down','Boffin') then raise exception 'Choose a valid faction'; end if;
     update suits_tables_private.seats set faction=f,ready=coalesce((b->>'ready')::boolean,false) where player=u;
   elsif act='leave' then
     delete from suits_tables_private.seats where player=u;
     if not exists(select 1 from suits_tables_private.seats where room=room_id) then
       delete from suits_tables_private.rooms where id=room_id;
     elsif rec.host=u then
       delete from public.suits_table_matches where room=room_id;
       update suits_tables_private.rooms set host=(select player from suits_tables_private.seats where room=room_id order by joined_at,player limit 1),status='lobby' where id=room_id;
       update suits_tables_private.seats set ready=false where room=room_id;
     end if;
     room_id:=null;
   elsif act='close' then
     delete from suits_tables_private.rooms where id=room_id;
     room_id:=null;
   elsif act='lock' then
     raise exception 'Start matches through the authenticated Tables engine';
   elsif act='reopen' then
     delete from public.suits_table_matches where room=room_id;
     update suits_tables_private.rooms set status='lobby' where id=room_id;
     update suits_tables_private.seats set ready=false where room=room_id;
   end if;
 elsif act='view' then
   null;
 else raise exception 'Unknown lobby action';
 end if;
 return jsonb_build_object(
  'me',u,
  'room',(select to_jsonb(r) from suits_tables_private.rooms r where id=room_id),
  'seats',coalesce((select jsonb_agg(jsonb_build_object('player',s.player,'name',a.screen_name,'faction',s.faction,'ready',s.ready,'active',s.last_seen_at>now()-interval '60 seconds') order by s.joined_at,s.player) from suits_tables_private.seats s join public.suits_accounts a on a.user_id=s.player where s.room=room_id),'[]'::jsonb),
  'incoming',coalesce((select jsonb_agg(jsonb_build_object('room',i.room,'name',r.name,'host',a.screen_name,'expires_at',i.expires_at)) from suits_tables_private.invites i join suits_tables_private.rooms r on r.id=i.room join public.suits_accounts a on a.user_id=r.host where i.player=u and r.status='lobby'),'[]'::jsonb),
  'outgoing',coalesce((select jsonb_agg(jsonb_build_object('player',i.player,'name',a.screen_name,'expires_at',i.expires_at)) from suits_tables_private.invites i join public.suits_accounts a on a.user_id=i.player where i.room=room_id and exists(select 1 from suits_tables_private.rooms r where r.id=room_id and r.host=u)),'[]'::jsonb),
  'available',coalesce((select jsonb_agg(jsonb_build_object('player',a.user_id,'name',a.screen_name) order by a.screen_name) from public.suits_pvp_presence p join public.suits_accounts a on a.user_id=p.user_id where p.seen_at>=now()-interval '45 seconds' and p.user_id<>u and not exists(select 1 from suits_tables_private.seats s where s.player=p.user_id)),'[]'::jsonb),
  'public_rooms',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'capacity',r.capacity,'occupied',(select count(*) from suits_tables_private.seats s where s.room=r.id))) from suits_tables_private.rooms r where r.public_join and r.status='lobby'),'[]'::jsonb)
 );
end $$;
revoke all on function suits_tables_private.lobby(jsonb) from public,anon,authenticated;
grant execute on function suits_tables_private.lobby(jsonb) to authenticated;
create function public.suits_table_lobby(b jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select suits_tables_private.lobby(b) $$;
revoke all on function public.suits_table_lobby(jsonb) from public,anon,authenticated;
grant execute on function public.suits_table_lobby(jsonb) to authenticated;
-- Called only by the server after generating the shuffled state. The same advisory lock
-- as the lobby prevents joins, kicks, settings edits and duplicate starts racing the deal.
create function suits_tables_private.start_match(p_host uuid,p_room uuid,p_roster jsonb,p_hp int,p_state jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare rec suits_tables_private.rooms%rowtype; roster jsonb; result jsonb; n int;
begin
 perform pg_catalog.pg_advisory_xact_lock(831401);
 select * into rec from suits_tables_private.rooms where id=p_room;
 if not found or rec.host<>p_host then raise exception 'Host only'; end if;
 if rec.status='locked' then
   select to_jsonb(m) into result from public.suits_table_matches m where m.room=p_room;
   if result is null then raise exception 'Table unavailable'; end if;
   return result;
 end if;
 select count(*),coalesce(jsonb_agg(jsonb_build_object('id',s.player,'faction',s.faction) order by s.joined_at,s.player),'[]'::jsonb)
 into n,roster from suits_tables_private.seats s where s.room=p_room;
 if n<2 or n>rec.capacity or roster is distinct from p_roster or rec.starting_hp<>p_hp then raise exception 'Table changed; refresh and try again'; end if;
 if exists(select 1 from suits_tables_private.seats s where s.room=p_room and (not s.ready or s.faction is null or s.last_seen_at<=now()-interval '60 seconds')) then raise exception 'All seated players must be active and ready'; end if;
 if p_state->>'engineVersion'<>'tables-1' or (p_state->>'version')::int<>0 or p_state->>'phase'<>'targeting' then raise exception 'Invalid initial match'; end if;
 insert into public.suits_table_matches(room,version,status,state) values(p_room,0,'active',p_state);
 update suits_tables_private.rooms set status='locked' where id=p_room;
 delete from suits_tables_private.invites where room=p_room;
 select to_jsonb(m) into result from public.suits_table_matches m where m.room=p_room;
 return result;
end $$;
revoke all on function suits_tables_private.start_match(uuid,uuid,jsonb,int,jsonb) from public,anon,authenticated;
grant usage on schema suits_tables_private to service_role;
grant execute on function suits_tables_private.start_match(uuid,uuid,jsonb,int,jsonb) to service_role;
create function public.suits_table_start(p_host uuid,p_room uuid,p_roster jsonb,p_hp int,p_state jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select suits_tables_private.start_match(p_host,p_room,p_roster,p_hp,p_state)
$$;
revoke all on function public.suits_table_start(uuid,uuid,jsonb,int,jsonb) from public,anon,authenticated;
grant execute on function public.suits_table_start(uuid,uuid,jsonb,int,jsonb) to service_role;
commit;
