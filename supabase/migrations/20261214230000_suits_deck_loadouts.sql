create table if not exists public.suits_deck_loadouts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null default '{"decks":[],"active":"starter:Diamonds"}'::jsonb,
 updated_at timestamptz not null default now(),
 constraint suits_deck_data_shape check (jsonb_typeof(data)='object' and jsonb_typeof(data->'decks')='array' and jsonb_array_length(data->'decks')<=10 and jsonb_typeof(data->'active')='string' and octet_length(data::text)<=16000)
);
alter table public.suits_deck_loadouts enable row level security;
revoke all on public.suits_deck_loadouts from anon, authenticated;
grant select,insert,update on public.suits_deck_loadouts to authenticated;
grant select on public.suits_deck_loadouts to service_role;
create policy suits_deck_read_own on public.suits_deck_loadouts for select to authenticated using ((select auth.uid())=user_id);
create policy suits_deck_insert_own on public.suits_deck_loadouts for insert to authenticated with check ((select auth.uid())=user_id);
create policy suits_deck_update_own on public.suits_deck_loadouts for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);