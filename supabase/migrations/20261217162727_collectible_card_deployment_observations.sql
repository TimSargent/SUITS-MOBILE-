create table public.suits_collectible_card_events (
 faction text not null check (faction='Diamonds'),
 edition smallint not null check (edition=1),
 serial integer not null,
 card_position smallint not null check (card_position between 1 and 13),
 owner_user_id uuid not null,
 mode text not null check (mode in ('career','competitive','practice','warfare','tables')),
 match_id text not null check (length(match_id) between 1 and 128),
 round_no smallint not null check (round_no between 1 and 100),
 recorded_at timestamptz not null default now(),
 primary key (owner_user_id,faction,edition,serial,card_position,mode,match_id,round_no),
 foreign key(faction,edition,serial) references public.suits_collectible_decks(faction,edition,serial)
);
comment on table public.suits_collectible_card_events is 'Append-only client-reported deployment observations for currently owned numbered collectible cards; one observation per card per engagement. Not an authoritative match result or reward ledger.';
create index suits_collectible_card_events_recent on public.suits_collectible_card_events(owner_user_id,faction,edition,serial,card_position,recorded_at desc);
alter table public.suits_collectible_card_events enable row level security;
revoke all on public.suits_collectible_card_events from public,anon,authenticated;
grant select on public.suits_collectible_card_events to authenticated;
grant insert (faction,edition,serial,card_position,owner_user_id,mode,match_id,round_no) on public.suits_collectible_card_events to authenticated;
grant select,insert,update,delete on public.suits_collectible_card_events to service_role;
create policy "Read current owned card events" on public.suits_collectible_card_events for select to authenticated using (
 (select auth.uid())=owner_user_id and exists (select 1 from public.suits_collectible_decks d where d.faction=suits_collectible_card_events.faction and d.edition=suits_collectible_card_events.edition and d.serial=suits_collectible_card_events.serial and d.owner_user_id=(select auth.uid()))
);
create policy "Append current owned card observations" on public.suits_collectible_card_events for insert to authenticated with check (
 (select auth.uid())=owner_user_id and exists (select 1 from public.suits_collectible_decks d where d.faction=suits_collectible_card_events.faction and d.edition=suits_collectible_card_events.edition and d.serial=suits_collectible_card_events.serial and d.owner_user_id=(select auth.uid()) and suits_collectible_card_events.card_position <= d.card_count)
);