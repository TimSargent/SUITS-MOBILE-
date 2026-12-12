-- Draft only: verified referral entitlement. Apply in staging before production.
begin;
create schema if not exists suits_referrals_private;
revoke all on schema suits_referrals_private from public,anon,authenticated;
grant usage on schema suits_referrals_private to authenticated;
create table suits_referrals_private.links (
 owner uuid primary key references auth.users(id) on delete cascade,
 token uuid not null unique default gen_random_uuid(),
 created_at timestamptz not null default now()
);
create table suits_referrals_private.attributions (
 referred uuid primary key references auth.users(id) on delete cascade,
 referrer uuid not null references auth.users(id) on delete cascade,
 signup_at timestamptz not null default now(),
 qualified_at timestamptz,
 check(referred<>referrer)
);
create table suits_referrals_private.entitlements (
 owner uuid not null references auth.users(id) on delete cascade,
 ability text not null check(ability='share-the-wealth'),
 earned_at timestamptz not null default now(),
 primary key(owner,ability)
);
alter table suits_referrals_private.links enable row level security;
alter table suits_referrals_private.attributions enable row level security;
alter table suits_referrals_private.entitlements enable row level security;
revoke all on all tables in schema suits_referrals_private from public,anon,authenticated;
-- Capture attribution at account creation, never from later editable user metadata.
create function suits_referrals_private.capture_signup() returns trigger
language plpgsql security definer set search_path='' as $$
declare code text:=new.raw_user_meta_data->>'suits_referral'; inviter uuid;
begin
 if code is null or code !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return new; end if;
 select l.owner into inviter from suits_referrals_private.links l where l.token=code::uuid;
 if inviter is not null and inviter<>new.id and not coalesce(new.is_anonymous,false) then
  insert into suits_referrals_private.attributions(referred,referrer) values(new.id,inviter) on conflict(referred) do nothing;
 end if;
 return new;
end $$;
revoke all on function suits_referrals_private.capture_signup() from public,anon,authenticated;
create trigger suits_capture_referral_signup after insert on auth.users for each row execute function suits_referrals_private.capture_signup();

create function suits_referrals_private.status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); token_id uuid; qualified int; earned boolean;
begin
 if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null and not coalesce(is_anonymous,false))
  or not exists(select 1 from public.suits_accounts where user_id=u) then raise exception 'Verified SUITS account required'; end if;
 insert into suits_referrals_private.links(owner) values(u) on conflict(owner) do nothing;
 select token into token_id from suits_referrals_private.links where owner=u;
 -- Called after a successful account claim. Each new verified account can credit one inviter once.
 update suits_referrals_private.attributions set qualified_at=now() where referred=u and qualified_at is null;
 insert into suits_referrals_private.entitlements(owner,ability)
 select referrer,'share-the-wealth' from suits_referrals_private.attributions where referred=u and qualified_at is not null
 on conflict(owner,ability) do nothing;
 select count(*) into qualified from suits_referrals_private.attributions where referrer=u and qualified_at is not null;
 select exists(select 1 from suits_referrals_private.entitlements where owner=u and ability='share-the-wealth') into earned;
 return jsonb_build_object('token',token_id,'qualified',qualified,'unlocked',earned,'ability','share-the-wealth');
end $$;
revoke all on function suits_referrals_private.status() from public,anon,authenticated;
grant execute on function suits_referrals_private.status() to authenticated;
create function public.suits_referral_status() returns jsonb language sql security invoker set search_path='' as $$select suits_referrals_private.status()$$;
revoke all on function public.suits_referral_status() from public,anon,authenticated;
grant execute on function public.suits_referral_status() to authenticated;
commit;
