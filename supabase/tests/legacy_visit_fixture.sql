-- First-party visit sessions, without account IDs, IP addresses or URL parameters.
create schema if not exists suits_visit_private;
revoke all on schema suits_visit_private from public,anon,authenticated;
grant usage on schema suits_visit_private to anon,authenticated;
create table if not exists suits_visit_private.browsers (
 browser_id uuid primary key, first_seen timestamptz not null, last_seen timestamptz not null
);
create table if not exists suits_visit_private.visits (
 browser_id uuid not null references suits_visit_private.browsers(browser_id) on delete cascade,
 started_at timestamptz not null, primary key(browser_id,started_at)
);
create index if not exists suits_visits_started_idx on suits_visit_private.visits(started_at);
create table if not exists suits_visit_private.config (singleton boolean primary key check(singleton), tracking_since timestamptz not null);
insert into suits_visit_private.config values(true,now()) on conflict do nothing;
alter table suits_visit_private.browsers enable row level security;
alter table suits_visit_private.visits enable row level security;
alter table suits_visit_private.config enable row level security;
revoke all on all tables in schema suits_visit_private from public,anon,authenticated;
create or replace function suits_visit_private.record_visit(p_browser uuid) returns void
language plpgsql security definer set search_path='' as $$
declare t timestamptz:=clock_timestamp(); prev timestamptz;
begin
 if p_browser is null then return; end if;
 -- Serialize requests from the same browser (including concurrent tabs).
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_browser::text,74162));
 select last_seen into prev from suits_visit_private.browsers where browser_id=p_browser;
 if prev is null then
  insert into suits_visit_private.browsers values(p_browser,t,t);
 elsif t>prev+interval '1 minute' then
  update suits_visit_private.browsers set last_seen=t where browser_id=p_browser;
 end if;
 if prev is null or t>=prev+interval '30 minutes' then
  insert into suits_visit_private.visits values(p_browser,t);
 end if;
end $$;
create or replace function public.suits_record_visit(p_browser uuid) returns void
language sql security invoker set search_path='' as $$ select suits_visit_private.record_visit(p_browser) $$;
revoke all on function suits_visit_private.record_visit(uuid),public.suits_record_visit(uuid) from public,anon,authenticated;
grant execute on function suits_visit_private.record_visit(uuid),public.suits_record_visit(uuid) to anon,authenticated;
