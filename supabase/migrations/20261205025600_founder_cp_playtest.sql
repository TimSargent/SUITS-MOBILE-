-- Explicit account grants resolved once to immutable verified user IDs.
-- Normal earned unlocks, balances, and match history remain unchanged.
create table suits_dev_private.cp_playtest_grants (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table suits_dev_private.cp_playtest_grants enable row level security;
revoke all on suits_dev_private.cp_playtest_grants from public, anon, authenticated;

create function suits_dev_private.sync_cp_playtest_grant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from suits_dev_private.cp_playtest_grants g where g.user_id = new.user_id) then
    new.snapshot := pg_catalog.jsonb_set(new.snapshot, '{founderCpPlaytest}', 'true'::jsonb, true);
  elsif new.snapshot ? 'founderCpPlaytest' then
    new.snapshot := new.snapshot - 'founderCpPlaytest';
  end if;
  return new;
end
$$;
revoke all on function suits_dev_private.sync_cp_playtest_grant() from public, anon, authenticated;

create trigger suits_profiles_cp_playtest
before insert or update of snapshot on public.suits_profiles
for each row execute function suits_dev_private.sync_cp_playtest_grant();
