-- Add only missing Verd First Edition starter entitlement rows.
-- The existing server issuance triggers generate immutable card IDs, provenance
-- and individual ownership. Never update/replace existing cards or decks.
-- Run as one migration transaction. Serialize this operation against issuance
-- and individual-card transfers; normal read access remains available.
lock table public.suits_collectible_decks in share row exclusive mode;
lock table public.suits_collectible_cards in share row exclusive mode;

create or replace function suits_collectibles_private.award_verd_from_diamond()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.faction='Diamonds' and new.edition=1 and new.owner_user_id is not null
    and new.card_count=13 and exists (
      select 1 from auth.users u join public.suits_accounts a on a.user_id=u.id
      where u.id=new.owner_user_id and u.email_confirmed_at is not null and u.is_anonymous is not true
    ) then
  -- Fail closed on unexpected conflicting serials rather than reassigning cards.
  if exists(select 1 from public.suits_collectible_decks v
     where v.faction='Verd' and v.edition=1 and v.owner_user_id=new.owner_user_id
       and (v.serial<>new.serial or v.card_count<>13 or v.original_signup_at is distinct from new.original_signup_at))
  then raise exception 'Verd First Edition existing entitlement does not match Diamond serial'; end if;
  insert into public.suits_collectible_decks
   (faction,edition,serial,owner_user_id,card_count,original_signup_at,art_variant,foil_positions,foil_awarded_at)
  values ('Verd',1,new.serial,new.owner_user_id,13,new.original_signup_at,'standard','{}'::smallint[],null)
  on conflict (owner_user_id,faction,edition) do nothing;
 end if;
 return new;
end $$;
revoke all on function suits_collectibles_private.award_verd_from_diamond() from public,anon,authenticated;
drop trigger if exists suits_award_verd_on_diamond on public.suits_collectible_decks;
create trigger suits_award_verd_on_diamond
after insert on public.suits_collectible_decks
for each row when (new.faction='Diamonds' and new.edition=1)
execute function suits_collectibles_private.award_verd_from_diamond();

do $$
declare
 old_decks jsonb;
 old_cards jsonb;
 old_deck_history jsonb;
 old_card_history jsonb;
 issued_serials integer[];
begin
 -- Each eligible account must have its existing verified, thirteen-card serial.
 if exists(
   select 1 from public.suits_accounts a join auth.users u on u.id=a.user_id
   where u.email_confirmed_at is not null and u.is_anonymous is not true
    and not exists(select 1 from public.suits_collectible_decks d
                   where d.owner_user_id=a.user_id and d.faction='Diamonds' and d.edition=1 and d.card_count=13)
 ) then raise exception 'Verd issuance stopped: verified account missing Diamond baseline'; end if;
 if exists(
   select 1 from public.suits_collectible_decks d join auth.users u on u.id=d.owner_user_id
   join public.suits_collectible_decks v on v.faction='Verd' and v.edition=1
       and (v.owner_user_id=d.owner_user_id or v.serial=d.serial)
   where d.faction='Diamonds' and d.edition=1 and d.card_count=13
    and u.email_confirmed_at is not null and u.is_anonymous is not true
    and (v.owner_user_id is distinct from d.owner_user_id or v.serial<>d.serial
      or v.card_count<>13 or v.original_signup_at is distinct from d.original_signup_at)
 ) then raise exception 'Verd issuance stopped: existing owner or serial conflict'; end if;

 -- Snapshot every existing Verd deck/card and its provenance. The relic's
 -- artwork, foil grants, ownership, timestamps and historical records must
 -- remain byte-for-byte equal as row values, including any transferred cards.
 select coalesce(jsonb_agg(to_jsonb(d)),'[]'::jsonb) into old_decks
 from public.suits_collectible_decks d where d.faction='Verd';
 select coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb) into old_cards
 from public.suits_collectible_cards c where c.faction='Verd';
 select coalesce(jsonb_agg(to_jsonb(h)),'[]'::jsonb) into old_deck_history
 from suits_collectibles_private.deck_provenance h where h.faction='Verd';
 select coalesce(jsonb_agg(to_jsonb(h)),'[]'::jsonb) into old_card_history
 from suits_collectibles_private.card_provenance h where h.faction='Verd';

 with minted as (
  insert into public.suits_collectible_decks
   (faction,edition,serial,owner_user_id,card_count,original_signup_at,art_variant,foil_positions,foil_awarded_at)
  select 'Verd',1,d.serial,d.owner_user_id,13,d.original_signup_at,'standard','{}'::smallint[],null
  from public.suits_collectible_decks d
  join auth.users u on u.id=d.owner_user_id
  join public.suits_accounts a on a.user_id=d.owner_user_id
  where d.faction='Diamonds' and d.edition=1 and d.card_count=13
   and u.email_confirmed_at is not null and u.is_anonymous is not true
   and not exists(select 1 from public.suits_collectible_decks v
     where v.faction='Verd' and v.edition=1 and v.owner_user_id=d.owner_user_id)
  order by d.serial
  on conflict(owner_user_id,faction,edition) do nothing
  returning serial
 ) select coalesce(array_agg(serial),'{}'::integer[]) into issued_serials from minted;

 -- Re-query all eligible serials, not just inserted rows. Count by original
 -- series rather than current owner: legitimate individual trades stay intact.
 if exists(
  select 1 from public.suits_collectible_decks d join auth.users u on u.id=d.owner_user_id
  where d.faction='Diamonds' and d.edition=1 and d.card_count=13
   and u.email_confirmed_at is not null and u.is_anonymous is not true
   and (not exists(select 1 from public.suits_collectible_decks v where v.faction='Verd' and v.edition=1
     and v.owner_user_id=d.owner_user_id and v.serial=d.serial and v.card_count=13
     and v.original_signup_at=d.original_signup_at)
    or (select count(*) from public.suits_collectible_cards c where c.faction='Verd' and c.edition=1 and c.serial=d.serial)<>13
    or exists(select 1 from public.suits_collectible_cards c where c.faction='Verd' and c.edition=1 and c.serial=d.serial
         and c.card_id<>'VERD-01-'||lpad(c.serial::text,5,'0')||'-'||lpad(c.card_position::text,2,'0')))
 ) then raise exception 'Verd serialization incomplete; rolling back'; end if;

 if exists(
  select 1 from public.suits_collectible_decks v join public.suits_collectible_cards c using(faction,edition,serial)
  where v.faction='Verd' and v.edition=1 and v.serial=any(issued_serials)
   and (v.art_variant<>'standard' or cardinality(v.foil_positions)<>0 or v.foil_awarded_at is not null
    or c.art_variant is distinct from 'standard' or cardinality(c.foil_positions)<>0 or c.foil_awarded_at is not null
    or c.owner_user_id is distinct from v.owner_user_id or c.original_signup_at is distinct from v.original_signup_at)
 ) then raise exception 'New Verd starters must be assigned, standard, and nonfoil'; end if;
 if exists(
   select 1 from unnest(issued_serials) s(serial)
   where (select count(*) from suits_collectibles_private.deck_provenance h
          where h.faction='Verd' and h.edition=1 and h.serial=s.serial and h.event_kind='issued')<>1
      or (select count(*) from suits_collectibles_private.card_provenance h
          where h.faction='Verd' and h.edition=1 and h.serial=s.serial and h.event_kind='issued')<>13
 ) then raise exception 'New Verd starter provenance incomplete'; end if;

 if exists(select 1 from jsonb_array_elements(old_decks) o(row_value)
           where not exists(select 1 from public.suits_collectible_decks d where to_jsonb(d)=o.row_value))
 or exists(select 1 from jsonb_array_elements(old_cards) o(row_value)
           where not exists(select 1 from public.suits_collectible_cards c where to_jsonb(c)=o.row_value))
 or exists(select 1 from jsonb_array_elements(old_deck_history) o(row_value)
           where not exists(select 1 from suits_collectibles_private.deck_provenance h where to_jsonb(h)=o.row_value))
 or exists(select 1 from jsonb_array_elements(old_card_history) o(row_value)
           where not exists(select 1 from suits_collectibles_private.card_provenance h where to_jsonb(h)=o.row_value))
 then raise exception 'Existing Verd ownership, foil, artwork or provenance changed; rolling back'; end if;
end $$;
