alter table suits_dev_private.members
  add column if not exists can_review boolean not null default false;

create table if not exists suits_dev_private.change_requests (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null,
  category text not null check(category in ('bug','balance','feature','polish')),
  title text not null check(char_length(title) between 3 and 100),
  description text not null check(char_length(description) between 10 and 2400),
  status text not null default 'new' check(status in ('new','planned','declined','done')),
  reviewed_by uuid references auth.users(id) on delete set null,
  review_note text not null default '' check(char_length(review_note)<=500),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  version integer not null default 1,
  unique(created_by,client_id)
);
alter table suits_dev_private.change_requests enable row level security;
create index if not exists change_requests_created_by_time
  on suits_dev_private.change_requests(created_by,created_at desc);

create or replace function public.suits_dev_room_get_requests(p_user uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object(
    'canReview',m.can_review,
    'tickets',coalesce(
      (select jsonb_agg(to_jsonb(q) order by (q.status='new') desc,q."createdAt" desc)
       from (
         select r.id, r.title, r.category, r.description, r.status, r.version,
           coalesce(w.display_name,'Former team member') author,
           r.created_at as "createdAt",r.reviewed_at as "reviewedAt",r.review_note as "reviewNote"
         from suits_dev_private.change_requests r
         left join suits_dev_private.members w on w.user_id=r.created_by
         where r.created_by=p_user or m.can_review
         order by (r.status='new') desc,r.created_at desc
         limit 60
       ) q),'[]'::jsonb)
  )
  from suits_dev_private.members m where m.user_id=p_user
$$;

create or replace function public.suits_dev_room_submit_request(
  p_user uuid, p_client_id uuid, p_category text, p_title text, p_description text
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare ticket uuid;
begin
  if not public.suits_dev_room_access(p_user) then return jsonb_build_object('error','forbidden'); end if;
  if p_client_id is null or p_category is null or p_category not in ('bug','balance','feature','polish')
   or p_title is null or char_length(btrim(p_title)) not between 3 and 100
   or p_description is null or char_length(btrim(p_description)) not between 10 and 2400
   then return jsonb_build_object('error','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('suits_dev_request:'||p_user::text,0));
  select r.id into ticket from suits_dev_private.change_requests r where r.created_by=p_user and r.client_id=p_client_id;
  if ticket is not null then return jsonb_build_object('id',ticket); end if;
  if (select count(*) from suits_dev_private.change_requests r where r.created_by=p_user and r.created_at>=now()-interval '24 hours')>=10
  then return jsonb_build_object('error','limit'); end if;
  insert into suits_dev_private.change_requests(created_by,client_id,category,title,description)
    values(p_user,p_client_id,p_category,btrim(p_title),btrim(p_description)) returning id into ticket;
  return jsonb_build_object('id',ticket);
end
$$;

create or replace function public.suits_dev_room_review_request(
  p_user uuid, p_id uuid, p_version integer, p_status text, p_note text
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare changed uuid;
begin
  if not exists(select 1 from suits_dev_private.members where user_id=p_user and can_review)
    then return jsonb_build_object('error','forbidden'); end if;
  if p_id is null or p_version is null or p_version<1 or p_status is null
   or p_status not in ('new','planned','declined','done') or p_note is null or char_length(p_note)>500
    then return jsonb_build_object('error','invalid'); end if;
  update suits_dev_private.change_requests
     set status=p_status,review_note=btrim(p_note),reviewed_by=p_user,reviewed_at=now(),version=version+1
   where id=p_id and version=p_version returning id into changed;
  if changed is null then return jsonb_build_object('error','conflict'); end if;
  return jsonb_build_object('id',changed);
end
$$;

revoke execute on function public.suits_dev_room_get_requests(uuid),
  public.suits_dev_room_submit_request(uuid,uuid,text,text,text),
  public.suits_dev_room_review_request(uuid,uuid,integer,text,text) from public, anon, authenticated;
grant execute on function public.suits_dev_room_get_requests(uuid),
  public.suits_dev_room_submit_request(uuid,uuid,text,text,text),
  public.suits_dev_room_review_request(uuid,uuid,integer,text,text) to service_role;
