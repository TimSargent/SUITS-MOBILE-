-- One shared, private SUITS issuer fingerprint, attached to every genuine collectible.
-- The public card_id stays unchanged. A keyed per-card proof binds the common mark to
-- that exact identity so merely copying the common fingerprint is not authentication.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
do $$
begin
 if to_regprocedure('extensions.hmac(bytea,bytea,text)') is null
 or to_regprocedure('extensions.gen_random_bytes(integer)') is null then
   raise exception 'SUITS authenticity requires pgcrypto in the extensions schema; verify extension location before migration';
 end if;
end $$;

-- Hold off concurrent issuance/transfers during initial seal backfill.
lock table public.suits_collectible_cards in share row exclusive mode;
lock table suits_collectibles_private.card_provenance in share row exclusive mode;

-- A single project-specific fingerprint and secret. Both generated inside PostgreSQL,
-- never committed to source code, never added to public inventory or match payloads.
create table suits_collectibles_private.card_issuer(
 issuer text primary key check(issuer='SUITS'),
 fingerprint uuid not null unique default gen_random_uuid(),
 signing_secret bytea not null check(octet_length(signing_secret)=32),
 created_at timestamptz not null default now()
);
alter table suits_collectibles_private.card_issuer enable row level security;
revoke all on suits_collectibles_private.card_issuer from public,anon,authenticated,service_role;
insert into suits_collectibles_private.card_issuer(issuer,signing_secret)
 values('SUITS',extensions.gen_random_bytes(32));

create table suits_collectibles_private.card_authenticity(
 card_id text primary key references public.suits_collectible_cards(card_id),
 issuer_fingerprint uuid not null references suits_collectibles_private.card_issuer(fingerprint),
 proof bytea not null unique check(octet_length(proof)=32),
 source text not null check(source in ('mint','legacy_backfill')),
 sealed_at timestamptz not null default now()
);
alter table suits_collectibles_private.card_authenticity enable row level security;
revoke all on suits_collectibles_private.card_authenticity from public,anon,authenticated,service_role;

-- HMAC-SHA-256 over a versioned, domain-separated message. The fingerprint is the same
-- for every card; the proof is not another card ID and never leaves the server.
create function suits_collectibles_private.card_issuer_proof(
 p_card_id text,p_fingerprint uuid,p_key bytea
) returns bytea language sql immutable strict set search_path='' as $$
 select extensions.hmac(convert_to('SUITS-CARD-V1|'||p_fingerprint::text||'|'||p_card_id,'UTF8'),p_key,'sha256')
$$;
revoke all on function suits_collectibles_private.card_issuer_proof(text,uuid,bytea) from public,anon,authenticated,service_role;

-- The canonical issuance row and its seal commit or roll back together.
create function suits_collectibles_private.seal_new_card()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into suits_collectibles_private.card_authenticity(card_id,issuer_fingerprint,proof,source)
 select new.card_id,i.fingerprint,suits_collectibles_private.card_issuer_proof(new.card_id,i.fingerprint,i.signing_secret),'mint'
 from suits_collectibles_private.card_issuer i where i.issuer='SUITS';
 if not found then raise exception 'Card issuance unavailable';end if;
 return new;
end $$;
revoke all on function suits_collectibles_private.seal_new_card() from public,anon,authenticated,service_role;
create trigger suits_seal_new_card after insert on public.suits_collectible_cards
for each row execute function suits_collectibles_private.seal_new_card();

-- Legacy inventory was not originally cryptographically sealed. Backfill only cards
-- with a matching issuance registry and exactly one original provenance event.
-- Mark them as legacy_backfill; never silently bless missing/repeated issuance.
with eligible as (
 select c.card_id
 from public.suits_collectible_cards c
 join public.suits_collectible_decks d using(faction,edition,serial)
 join suits_collectibles_private.card_provenance h using(faction,edition,serial,card_position)
 where c.card_position between 1 and d.card_count
 group by c.card_id having count(h.sequence) filter(where h.event_kind='issued')=1
)
insert into suits_collectibles_private.card_authenticity(card_id,issuer_fingerprint,proof,source)
select e.card_id,i.fingerprint,suits_collectibles_private.card_issuer_proof(e.card_id,i.fingerprint,i.signing_secret),'legacy_backfill'
from eligible e cross join suits_collectibles_private.card_issuer i where i.issuer='SUITS';

-- Server verification returns a state, not the shared mark, secret or HMAC.
create function suits_collectibles_private.card_authenticity_state(p_card_id text)
returns text language sql stable security definer set search_path='' as $$
 select case
  when a.card_id is null then 'missing_seal'
  when i.issuer is distinct from 'SUITS' then 'invalid_seal'
  when a.proof is distinct from suits_collectibles_private.card_issuer_proof(c.card_id,i.fingerprint,i.signing_secret) then 'invalid_seal'
  else 'authentic'
 end
 from public.suits_collectible_cards c
 left join suits_collectibles_private.card_authenticity a on a.card_id=c.card_id
 left join suits_collectibles_private.card_issuer i on i.fingerprint=a.issuer_fingerprint
 where c.card_id=p_card_id
$$;
revoke all on function suits_collectibles_private.card_authenticity_state(text) from public,anon,authenticated,service_role;

create function public.suits_card_authenticity_status(p_card_id text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('card_id',p_card_id,
  'status',coalesce(suits_collectibles_private.card_authenticity_state(p_card_id),'not_found'))
$$;
revoke all on function public.suits_card_authenticity_status(text) from public,anon,authenticated;
grant execute on function public.suits_card_authenticity_status(text) to service_role;

-- Extend the existing operator audit and duplicate incident report to cover seals.
create or replace function public.suits_card_integrity_audit(
 p_faction text default null, p_edition smallint default null, p_serial integer default null
) returns jsonb
language sql stable security definer set search_path='' as $$
 with registry as (
   select d.faction,d.edition,d.serial,d.card_count
   from public.suits_collectible_decks d
   where (p_faction is null or d.faction=p_faction)
     and (p_edition is null or d.edition=p_edition)
     and (p_serial is null or d.serial=p_serial)
 ), expected as (
   select d.faction,d.edition,d.serial,n::smallint as card_position
   from registry d cross join lateral generate_series(1,d.card_count::integer) as x(n)
 ), cards as (
   select c.faction,c.edition,c.serial,c.card_position,c.card_id
   from public.suits_collectible_cards c
   where (p_faction is null or c.faction=p_faction)
     and (p_edition is null or c.edition=p_edition)
     and (p_serial is null or c.serial=p_serial)
 ), issuance as (
   select c.card_id,count(h.sequence) filter(where h.event_kind='issued') as issued_count
   from cards c left join suits_collectibles_private.card_provenance h
    using(faction,edition,serial,card_position)
   group by c.card_id
 ), seals as (
   select card_id,suits_collectibles_private.card_authenticity_state(card_id) as status from cards
 ), issues as (
   select jsonb_build_object('kind','duplicate_card_id','card_id',card_id,'copies',count(*)) as issue
   from cards group by card_id having count(*)>1
   union all
   select jsonb_build_object('kind','missing_card','faction',e.faction,'edition',e.edition,'serial',e.serial,'position',e.card_position)
   from expected e left join cards c using(faction,edition,serial,card_position) where c.card_id is null
   union all
   select jsonb_build_object('kind','unregistered_card','card_id',c.card_id)
   from cards c left join expected e using(faction,edition,serial,card_position) where e.card_position is null
   union all
   select jsonb_build_object('kind','unexpected_issuance_history','card_id',card_id,'issuances',issued_count)
   from issuance where issued_count<>1
   union all
   select jsonb_build_object('kind','card_authenticity_failure','card_id',card_id,'status',status)
   from seals where status is distinct from 'authentic'
 )
 select jsonb_build_object(
   'ok',not exists(select 1 from issues),
   'decks',(select count(*) from registry),
   'expected_cards',(select count(*) from expected),
   'registered_cards',(select count(*) from cards),
   'issue_count',(select count(*) from issues),
   'issues',coalesce((select jsonb_agg(issue order by issue::text) from issues),'[]'::jsonb)
 )
$$;
revoke all on function public.suits_card_integrity_audit(text,smallint,integer) from public,anon,authenticated;
grant execute on function public.suits_card_integrity_audit(text,smallint,integer) to service_role;


-- Prevent transfer into another player's inventory if a seal is absent or invalid.
-- Retirement/account deletion may still clear ownership; ordinary gameplay references,
-- foil refreshes and valid trades never generate another authenticity record.
create function suits_collectibles_private.verify_card_transfer()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.owner_user_id is distinct from new.owner_user_id and new.owner_user_id is not null
 and suits_collectibles_private.card_authenticity_state(old.card_id) is distinct from 'authentic' then
   perform suits_collectibles_private.log_card_integrity_incident(
     'authenticity_transfer_failure',old.faction,old.edition,old.serial,old.card_position);
   raise exception 'Card transfer unavailable' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function suits_collectibles_private.verify_card_transfer() from public,anon,authenticated,service_role;
create trigger suits_verify_card_transfer before update of owner_user_id on public.suits_collectible_cards
for each row execute function suits_collectibles_private.verify_card_transfer();

-- Report unsealed or invalid historical registry entries; no automatic confiscation,
-- resealing or assertion that an observed discrepancy proves a player cheated.
do $$
declare report jsonb:=public.suits_card_integrity_audit();
begin
 if not (report->>'ok')::boolean then
   raise log 'SUITS_CARD_INTEGRITY_AUDIT %',jsonb_build_object('reason','authenticity_baseline','constraint_audit',report);
 end if;
end $$;
