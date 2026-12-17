create table public.suits_collectible_decks (
  faction text not null check (faction in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator','Mimics','Crystalline')),
  edition smallint not null check (edition between 1 and 99),
  serial integer not null check (serial between 1 and 99999),
  owner_user_id uuid references public.suits_accounts(user_id) on delete set null,
  card_count smallint not null default 13 check (card_count between 1 and 99),
  original_signup_at timestamptz not null,
  awarded_at timestamptz not null default now(),
  primary key (faction, edition, serial),
  unique (owner_user_id, faction, edition)
);
comment on table public.suits_collectible_decks is 'Server-owned collectible deck entitlements; independent of combat loadouts. Deck serial is permanent and not reused if ownership is removed.';
alter table public.suits_collectible_decks enable row level security;
revoke all on public.suits_collectible_decks from public, anon, authenticated;
grant select on public.suits_collectible_decks to authenticated;
grant select, insert, update, delete on public.suits_collectible_decks to service_role;
create policy "Players can read their own collectible decks" on public.suits_collectible_decks
  for select to authenticated using ((select auth.uid()) = owner_user_id);
insert into public.suits_collectible_decks (faction,edition,serial,owner_user_id,card_count,original_signup_at)
select 'Diamonds',1,(row_number() over (order by u.created_at,a.user_id))::integer,a.user_id,13,u.created_at
from public.suits_accounts a join auth.users u on u.id=a.user_id
where u.email_confirmed_at is not null and u.is_anonymous is not true;
