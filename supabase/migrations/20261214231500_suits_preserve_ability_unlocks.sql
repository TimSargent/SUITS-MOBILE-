-- Preserve earned ability IDs when a different signed-in device syncs an older snapshot.
create or replace function public.suits_preserve_ability_unlocks()
returns trigger language plpgsql security invoker set search_path = pg_catalog, public as $$
declare merged jsonb;
begin
  if jsonb_typeof(new.snapshot) <> 'object' then return new; end if;
  select coalesce(jsonb_object_agg(faction, abilities),'{}'::jsonb) into merged
  from (
    select faction, jsonb_agg(distinct ability order by ability) as abilities
    from (
      select u.key as faction, a.value as ability
      from jsonb_each(case when jsonb_typeof(old.snapshot->'unlocks')='object' then old.snapshot->'unlocks' else '{}'::jsonb end) u
      cross join lateral jsonb_array_elements_text(case when jsonb_typeof(u.value)='array' then u.value else '[]'::jsonb end) a
      union
      select u.key as faction, a.value as ability
      from jsonb_each(case when jsonb_typeof(new.snapshot->'unlocks')='object' then new.snapshot->'unlocks' else '{}'::jsonb end) u
      cross join lateral jsonb_array_elements_text(case when jsonb_typeof(u.value)='array' then u.value else '[]'::jsonb end) a
    ) ids group by faction
  ) grouped;
  new.snapshot := jsonb_set(new.snapshot,'{unlocks}',merged,true);
  return new;
end $$;
drop trigger if exists suits_preserve_ability_unlocks on public.suits_profiles;
create trigger suits_preserve_ability_unlocks before update of snapshot on public.suits_profiles for each row execute function public.suits_preserve_ability_unlocks();
revoke execute on function public.suits_preserve_ability_unlocks() from public, anon, authenticated;