-- Dedicated private inbox; only the authenticated Edge Function may call these RPCs.
-- The service role is trusted server-side. No new grants to the public player roles.
begin;
create table suits_dev_private.player_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.suits_accounts(user_id) on delete cascade,
  client_id uuid not null,
  author text not null,
  category text not null check (category in ('bug','balance','mechanics','idea','other')),
  title text not null check (char_length(title) between 3 and 100),
  description text not null check (char_length(description) between 10 and 2400),
  build text not null check (build ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
alter table suits_dev_private.player_feedback enable row level security;
revoke all on suits_dev_private.player_feedback from public, anon, authenticated, service_role;
grant usage on schema suits_dev_private to service_role;
grant select, insert on suits_dev_private.player_feedback to service_role;
create index player_feedback_recency on suits_dev_private.player_feedback (created_at desc,id desc);
create index player_feedback_account_recency on suits_dev_private.player_feedback (user_id,created_at desc);

create function public.suits_dev_room_submit_player_feedback(
  p_user uuid,p_client_id uuid,p_category text,p_title text,p_description text,p_build text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  player_name text;
  previous suits_dev_private.player_feedback%rowtype;
  ticket uuid;
begin
  -- Edge Function supplies p_user from a verified bearer token; it is never taken from the form.
  select screen_name into player_name from public.suits_accounts where user_id=p_user;
  if player_name is null then return jsonb_build_object('error','forbidden'); end if;
  if p_client_id is null or p_category is null or p_category not in ('bug','balance','mechanics','idea','other')
     or p_title is null or char_length(p_title)>100 or char_length(btrim(p_title))<3
     or p_description is null or char_length(p_description)>2400 or char_length(btrim(p_description))<10
     or p_build is null or p_build !~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$'
     then return jsonb_build_object('error','invalid'); end if;
  -- Serialize all reports for this account: an ambiguous network retry cannot make a duplicate
  -- and concurrent submissions cannot bypass the per-account limit.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('suits_player_feedback:'||p_user::text,0));
  select * into previous from suits_dev_private.player_feedback where user_id=p_user and client_id=p_client_id;
  if found then
    if (previous.category,previous.title,previous.description,previous.build) is distinct from
       (p_category,btrim(p_title),btrim(p_description),p_build)
      then return jsonb_build_object('error','conflict'); end if;
    return jsonb_build_object('id',previous.id);
  end if;
  if (select count(*) from suits_dev_private.player_feedback
        where user_id=p_user and created_at>=now()-interval '24 hours')>=10
    then return jsonb_build_object('error','limit'); end if;
  insert into suits_dev_private.player_feedback(user_id,client_id,author,category,title,description,build)
    values(p_user,p_client_id,player_name,p_category,btrim(p_title),btrim(p_description),p_build)
    returning id into ticket;
  return jsonb_build_object('id',ticket);
end $$;

create function public.suits_dev_room_list_player_feedback(p_user uuid,p_offset integer default 0)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
begin
  -- Defense in depth: even the service-only read RPC checks current Dev Room membership.
  if not public.suits_dev_room_access(p_user) then return null; end if;
  if p_offset is null or p_offset<0 or p_offset>1000000 then return null; end if;
  return jsonb_build_object(
    'total',(select count(*) from suits_dev_private.player_feedback),
    'items',coalesce((
      select jsonb_agg(to_jsonb(page) order by page."createdAt" desc,page.id desc)
      from (select id,author,category,title,description,build,created_at as "createdAt"
        from suits_dev_private.player_feedback
        order by created_at desc,id desc limit 50 offset p_offset) page
    ),'[]'::jsonb));
end $$;

revoke all on function public.suits_dev_room_submit_player_feedback(uuid,uuid,text,text,text,text) from public, anon, authenticated;
revoke all on function public.suits_dev_room_list_player_feedback(uuid,integer) from public, anon, authenticated;
grant execute on function public.suits_dev_room_submit_player_feedback(uuid,uuid,text,text,text,text) to service_role;
grant execute on function public.suits_dev_room_list_player_feedback(uuid,integer) to service_role;
commit;
