-- Metadata-only wakeup channel. No match state, cards, hands, or opponent details.
create table if not exists public.suits_pvp_signals (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 changed_at timestamptz not null default now()
);
alter table public.suits_pvp_signals enable row level security;
revoke all on table public.suits_pvp_signals from public, anon, authenticated;
grant select on table public.suits_pvp_signals to authenticated;
grant select, insert, update on table public.suits_pvp_signals to service_role;
create policy "read own pvp signal" on public.suits_pvp_signals for select to authenticated using ((select auth.uid())=user_id);
create or replace function public.suits_pvp_notify_signal() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if new.version=old.version and new.status=old.status then return new; end if;
 end if;
 insert into public.suits_pvp_signals(user_id,revision,changed_at)
 select x,1,now() from (select distinct unnest(array[new.p1,new.p2]) as x) t order by x
 on conflict(user_id) do update set revision=public.suits_pvp_signals.revision+1,changed_at=excluded.changed_at;
 return new;
exception when others then
 raise warning 'PvP signal write failed: %',sqlstate;
 return new;
end $$;
revoke execute on function public.suits_pvp_notify_signal() from public, anon, authenticated;
grant execute on function public.suits_pvp_notify_signal() to service_role;
create trigger suits_pvp_signal_change after insert or update of version,status on public.suits_pvp_matches for each row execute function public.suits_pvp_notify_signal();
alter publication supabase_realtime add table public.suits_pvp_signals;
