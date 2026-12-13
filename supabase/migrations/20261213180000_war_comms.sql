-- War Comms: separate, membership-scoped channel; never modifies combat state.
begin;
create schema if not exists suits_comms_private;
revoke all on schema suits_comms_private from public,anon,authenticated;
grant usage on schema suits_comms_private to authenticated;
create table suits_comms_private.messages(
 id uuid primary key default gen_random_uuid(),
 mode text not null check(mode in ('warfare','tables')),
 scope uuid not null,
 sender uuid not null references auth.users(id) on delete cascade,
 sender_name text not null,
 body text not null check(char_length(body) between 1 and 180),
 sent_at timestamptz not null default clock_timestamp()
);
create index comms_scope_time on suits_comms_private.messages(mode,scope,sent_at desc,id);
create index comms_sender_time on suits_comms_private.messages(sender,sent_at desc);
create table suits_comms_private.blocks(
 owner uuid not null references auth.users(id) on delete cascade,
 blocked uuid not null references auth.users(id) on delete cascade,
 primary key(owner,blocked), check(owner<>blocked)
);
create table suits_comms_private.reports(
 reporter uuid not null references auth.users(id) on delete cascade,
 message_id uuid not null,
 sender uuid not null,
 mode text not null, scope uuid not null, body text not null,
 reported_at timestamptz not null default now(),
 primary key(reporter,message_id)
);
alter table suits_comms_private.messages enable row level security;
alter table suits_comms_private.blocks enable row level security;
alter table suits_comms_private.reports enable row level security;
revoke all on all tables in schema suits_comms_private from public,anon,authenticated;
create function suits_comms_private.dispatch(b jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid(); a text := b->>'action'; k text := b->>'mode';
 sid uuid := (b->>'scope')::uuid; name text; txt text;
 msg suits_comms_private.messages%rowtype; since timestamptz := now()-interval '7 days';
begin
 if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null and not is_anonymous) then raise exception 'Verified account required'; end if;
 select screen_name into name from public.suits_accounts where user_id=u;
 if name is null then raise exception 'Screen name required'; end if;
 if k='warfare' then
  if not exists(select 1 from public.suits_pvp_matches m where m.id=sid and u in (m.p1,m.p2) and m.status in ('active','finished')) then raise exception 'Channel unavailable'; end if;
 elsif k='tables' then
  if not exists(select 1 from suits_tables_private.seats s where s.room=sid and s.player=u) then raise exception 'Channel unavailable'; end if;
  select greatest(since,s.joined_at) into since from suits_tables_private.seats s where s.room=sid and s.player=u;
 else raise exception 'Invalid channel'; end if;
 if a='send' then
  if k='warfare' and not exists(select 1 from public.suits_pvp_matches m where m.id=sid and m.status='active') then raise exception 'Match ended'; end if;
  txt := trim(b->>'body');
  if txt is null or char_length(txt) not between 1 and 180 or txt ~ '[[:cntrl:]]' then raise exception 'Invalid message'; end if;
  if k='warfare' and txt not in ('Good luck!','Well played.','Nice move!','You got me.','Rematch?','Good game!') then raise exception 'Choose a quick message'; end if;
  if k='tables' and (txt ~* '(https?://|www[.]|[[:alnum:]._%+-]+@[[:alnum:].-]+[.][[:alpha:]]{2,})' or txt ~* '\m(fuck|shit|bitch|cunt|nigger|faggot)\M') then raise exception 'Message not allowed'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text, 417));
  if exists(select 1 from suits_comms_private.messages m where m.sender=u and m.sent_at>clock_timestamp()-interval '2 seconds') or (select count(*) from suits_comms_private.messages m where m.sender=u and m.sent_at>clock_timestamp()-interval '1 minute')>=12 then raise exception 'Slow down before sending again'; end if;
  insert into suits_comms_private.messages(mode,scope,sender,sender_name,body) values(k,sid,u,name,txt);
 elsif a in ('report','block') then
  select * into msg from suits_comms_private.messages m where m.id=(b->>'message_id')::uuid and m.mode=k and m.scope=sid and m.sender<>u and m.sent_at>=since;
  if not found then raise exception 'Message unavailable'; end if;
  if a='block' then insert into suits_comms_private.blocks(owner,blocked) values(u,msg.sender) on conflict do nothing;
  else insert into suits_comms_private.reports(reporter,message_id,sender,mode,scope,body) values(u,msg.id,msg.sender,k,sid,msg.body) on conflict do nothing;
  end if;
 elsif a='unblock' then
  delete from suits_comms_private.blocks where owner=u and blocked=(b->>'player')::uuid;
 elsif a is distinct from 'view' then raise exception 'Unknown action'; end if;
 return jsonb_build_object('me',u,'blocked',coalesce((select jsonb_agg(jsonb_build_object('id',bl.blocked,'name',coalesce(ac.screen_name,'Player'))) from suits_comms_private.blocks bl left join public.suits_accounts ac on ac.user_id=bl.blocked where bl.owner=u),'[]'::jsonb),'messages',
 coalesce((select jsonb_agg(to_jsonb(q) order by q.sent_at,q.id) from
 (select m.id,m.sender,m.sender_name,m.body,m.sent_at from suits_comms_private.messages m where m.mode=k and m.scope=sid and m.sent_at>=since and not exists(select 1 from suits_comms_private.blocks bl where (bl.owner=u and bl.blocked=m.sender) or (bl.owner=m.sender and bl.blocked=u)) order by m.sent_at desc,m.id desc limit 100) q),'[]'::jsonb));
end $$;
revoke all on function suits_comms_private.dispatch(jsonb) from public,anon,authenticated;
grant execute on function suits_comms_private.dispatch(jsonb) to authenticated;
create function public.suits_war_comms(b jsonb) returns jsonb language sql security invoker set search_path='' as $$ select suits_comms_private.dispatch(b) $$;
revoke all on function public.suits_war_comms(jsonb) from public,anon,authenticated;
grant execute on function public.suits_war_comms(jsonb) to authenticated;
commit;
