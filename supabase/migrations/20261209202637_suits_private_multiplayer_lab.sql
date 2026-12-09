create table public.suits_pvp_lab_sessions (owner uuid primary key references auth.users(id) on delete cascade,id uuid not null unique,version integer not null check(version>=0),state jsonb not null,updated_at timestamptz not null default now());
alter table public.suits_pvp_lab_sessions enable row level security;
revoke all on public.suits_pvp_lab_sessions from public, anon, authenticated, service_role;
grant select, insert, update on public.suits_pvp_lab_sessions to service_role;
