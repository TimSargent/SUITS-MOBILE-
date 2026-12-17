-- Permanent Edition 01 Diamond identifiers for verified SUITS accounts.
-- A private transactional high-water mark prevents reuse, concurrent duplication,
-- and skipped numbers from a rolled-back account creation.
create schema if not exists suits_collectibles_private;
revoke all on schema suits_collectibles_private from public, anon, authenticated;
create table if not exists suits_collectibles_private.serial_counter (
  faction text not null,
  edition smallint not null,
  last_serial integer not null check (last_serial between 0 and 99999),
  primary key (faction,edition)
);
alter table suits_collectibles_private.serial_counter enable row level security;
revoke all on suits_collectibles_private.serial_counter from public, anon, authenticated;
lock table public.suits_collectible_decks in share row exclusive mode;
insert into suits_collectibles_private.serial_counter (faction,edition,last_serial)
select 'Diamonds',1,coalesce(max(serial),0)
from public.suits_collectible_decks where faction='Diamonds' and edition=1
on conflict (faction,edition) do update
set last_serial=greatest(suits_collectibles_private.serial_counter.last_serial,excluded.last_serial);

create or replace function suits_collectibles_private.award_verified_diamond(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare signup timestamptz; new_serial integer;
begin
  select u.created_at into signup
  from auth.users u join public.suits_accounts a on a.user_id=u.id
  where u.id=p_user and u.email_confirmed_at is not null and u.is_anonymous is not true;
  if not found then return; end if;

  -- Serialize only issuance, not reads or play. Recheck ownership under the lock.
  perform 1 from suits_collectibles_private.serial_counter
    where faction='Diamonds' and edition=1 for update;
  if exists(select 1 from public.suits_collectible_decks
    where owner_user_id=p_user and faction='Diamonds' and edition=1) then return; end if;

  update suits_collectibles_private.serial_counter
  set last_serial=greatest(last_serial,coalesce((select max(d.serial)
    from public.suits_collectible_decks d where d.faction='Diamonds' and d.edition=1),0))+1
  where faction='Diamonds' and edition=1 returning last_serial into new_serial;
  insert into public.suits_collectible_decks
    (faction,edition,serial,owner_user_id,card_count,original_signup_at)
  values ('Diamonds',1,new_serial,p_user,13,signup);
end;
$$;
revoke all on function suits_collectibles_private.award_verified_diamond(uuid) from public, anon, authenticated;

create or replace function suits_collectibles_private.on_account()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform suits_collectibles_private.award_verified_diamond(new.user_id);
  return new;
end;
$$;
revoke all on function suits_collectibles_private.on_account() from public, anon, authenticated;

create or replace function suits_collectibles_private.on_email_verified()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and new.is_anonymous is not true then
    perform suits_collectibles_private.award_verified_diamond(new.id);
  end if;
  return new;
end;
$$;
revoke all on function suits_collectibles_private.on_email_verified() from public, anon, authenticated;

create trigger suits_award_diamond_on_account
after insert on public.suits_accounts
for each row execute function suits_collectibles_private.on_account();
create trigger suits_award_diamond_on_verification
after update of email_confirmed_at,is_anonymous on auth.users
for each row when (new.email_confirmed_at is not null)
execute function suits_collectibles_private.on_email_verified();

-- Backfill any eligible account created during development, in signup order.
do $$
declare u record;
begin
  for u in select a.user_id from public.suits_accounts a join auth.users au on au.id=a.user_id
      where au.email_confirmed_at is not null and au.is_anonymous is not true
      and not exists(select 1 from public.suits_collectible_decks d where d.owner_user_id=a.user_id and d.faction='Diamonds' and d.edition=1)
      order by au.created_at,a.user_id
  loop perform suits_collectibles_private.award_verified_diamond(u.user_id); end loop;
end;
$$;
