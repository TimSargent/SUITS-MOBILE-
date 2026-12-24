-- Client-only presentation flag. Once an account dismisses the introduction,
-- a stale profile save from a second device must not undo it.
create or replace function public.suits_preserve_intro_seen()
returns trigger language plpgsql security invoker set search_path = pg_catalog, public as $$
begin
  if jsonb_typeof(new.snapshot) = 'object' and old.snapshot->'introSeenV1' = 'true'::jsonb then
    new.snapshot := jsonb_set(new.snapshot, '{introSeenV1}', 'true'::jsonb, true);
  end if;
  return new;
end $$;
drop trigger if exists suits_preserve_intro_seen on public.suits_profiles;
create trigger suits_preserve_intro_seen before update of snapshot on public.suits_profiles
for each row execute function public.suits_preserve_intro_seen();
revoke execute on function public.suits_preserve_intro_seen() from public, anon, authenticated;
