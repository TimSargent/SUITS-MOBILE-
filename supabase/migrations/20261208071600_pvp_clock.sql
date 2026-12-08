-- Enable the independent PvP deadline worker. No player session is required.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
 if not exists(select 1 from vault.secrets where name='suits_pvp_clock_token') then
  perform vault.create_secret(gen_random_uuid()::text||gen_random_uuid()::text,'suits_pvp_clock_token','Internal PvP deadline worker token');
 end if;
end $$;

create or replace function public.suits_pvp_clock_authorized(p_token text)
returns boolean language sql security definer set search_path=''
as $$
 select exists(select 1 from vault.decrypted_secrets
  where name='suits_pvp_clock_token' and decrypted_secret=p_token and p_token is not null)
$$;
revoke all on function public.suits_pvp_clock_authorized(text) from public,anon,authenticated;
grant execute on function public.suits_pvp_clock_authorized(text) to service_role;

-- Only enqueue a request when at least one match actually has a due clock.
select cron.schedule('suits-pvp-clock','2 seconds',$job$
 select net.http_post(
   url:='https://amvuwsogyepmcmankdfh.supabase.co/functions/v1/suits-pvp',
   headers:=jsonb_build_object('Content-Type','application/json','x-suits-clock-token',v.decrypted_secret),
   body:='{}'::jsonb,timeout_milliseconds:=10000
 )
 from vault.decrypted_secrets v
 where v.name='suits_pvp_clock_token'
 and exists(select 1 from public.suits_pvp_matches
  where status='active' and state->'clock'->>'deadline' <=
  to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
$job$);
