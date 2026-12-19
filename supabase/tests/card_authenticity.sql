-- Run only on an isolated SUITS database after applying all migrations.
-- psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/card_authenticity.sql
-- Fixtures, simulated tamper, and account ownership changes roll back.
begin;
do $$
declare r text; s int; c1 text;c2 text;mark1 uuid;mark2 uuid; proof1 bytea;proof2 bytea;
 audit jsonb; u uuid; result jsonb;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(r,'suits_collectibles_private.card_issuer','SELECT')
   or has_table_privilege(r,'suits_collectibles_private.card_issuer','INSERT')
   or has_table_privilege(r,'suits_collectibles_private.card_issuer','UPDATE')
   or has_table_privilege(r,'suits_collectibles_private.card_issuer','DELETE')
   or has_table_privilege(r,'suits_collectibles_private.card_authenticity','SELECT')
   or has_table_privilege(r,'suits_collectibles_private.card_authenticity','INSERT')
   or has_table_privilege(r,'suits_collectibles_private.card_authenticity','UPDATE')
   or has_table_privilege(r,'suits_collectibles_private.card_authenticity','DELETE')
   or has_function_privilege(r,'suits_collectibles_private.card_authenticity_state(text)','EXECUTE') then
     raise exception 'Private authenticity credentials accessible to %',r;
   end if;
 end loop;
 if has_function_privilege('anon','public.suits_card_authenticity_status(text)','EXECUTE')
 or has_function_privilege('authenticated','public.suits_card_authenticity_status(text)','EXECUTE')
 or not has_function_privilege('service_role','public.suits_card_authenticity_status(text)','EXECUTE') then
   raise exception 'Authenticity status RPC must be service-role only';
 end if;
 if exists(select 1 from information_schema.columns where table_schema='public' and table_name='suits_collectible_cards'
 and column_name in ('issuer_fingerprint','proof','signing_secret')) then
   raise exception 'A private authentication field leaked into the public inventory';
 end if;
 select n into s from generate_series(99999,1,-1) n where not exists(
   select 1 from public.suits_collectible_decks d where d.faction='Diamonds' and d.edition=98 and d.serial=n) limit 1;
 if s is null then raise exception 'No available test serial';end if;
 insert into public.suits_collectible_decks(faction,edition,serial,owner_user_id,card_count,original_signup_at)
 values('Diamonds',98,s,null,13,now());
 select card_id into c1 from public.suits_collectible_cards where faction='Diamonds' and edition=98 and serial=s and card_position=13;
 select card_id into c2 from public.suits_collectible_cards where faction='Diamonds' and edition=98 and serial=s and card_position=12;
 select issuer_fingerprint,proof into mark1,proof1 from suits_collectibles_private.card_authenticity where card_id=c1 and source='mint';
 select issuer_fingerprint,proof into mark2,proof2 from suits_collectibles_private.card_authenticity where card_id=c2 and source='mint';
 if mark1 is null or mark2 is null or mark1 is distinct from mark2 or proof1 is null or proof2 is null or proof1=proof2 then
   raise exception 'New cards must share the SUITS mark but have identity-bound authentication proofs';
 end if;
 if (select count(distinct issuer_fingerprint) from suits_collectibles_private.card_authenticity)<>1 then
   raise exception 'More than one SUITS issuer fingerprint found';
 end if;
 result:=public.suits_card_authenticity_status(c1);
 if result->>'status' is distinct from 'authentic' or result ?| array['proof','issuer_fingerprint','signing_secret'] then
   raise exception 'Authenticity result incorrect or leaks credential';
 end if;
 audit:=public.suits_card_integrity_audit('Diamonds',98::smallint,s);
 if audit->>'ok' is distinct from 'true' then raise exception 'Valid new mint does not reconcile';end if;

 -- The proof cannot be copied to another card. It also cannot be reused while
 -- attached to its original card because the private table has a unique constraint.
 begin
   update suits_collectibles_private.card_authenticity set proof=proof1 where card_id=c2;
   raise exception 'Proof copied between cards';
 exception when unique_violation then null;
 end;
 -- A valid card may change owner without resealing; optional when a fixture account exists.
 select user_id into u from public.suits_accounts limit 1;
 if u is not null then
   update public.suits_collectible_cards set owner_user_id=u where card_id=c1;
 end if;
 update public.suits_collectible_decks set foil_positions=array[13]::smallint[],foil_awarded_at=now()
 where faction='Diamonds' and edition=98 and serial=s;
 if not exists(select 1 from suits_collectibles_private.card_authenticity where card_id=c1 and issuer_fingerprint=mark1 and proof=proof1)
 or (select owner_user_id from public.suits_collectible_cards where card_id=c1) is distinct from u then
   raise exception 'Ownership/cosmetic update changed authenticity or owner';
 end if;

 -- A privileged test-only tamper shows a genuinely invalid proof is detected.
 update suits_collectibles_private.card_authenticity set proof=set_byte(proof,0,(get_byte(proof,0)+1)%256) where card_id=c1;
 if public.suits_card_authenticity_status(c1)->>'status' is distinct from 'invalid_seal' then raise exception 'Tampered proof was accepted';end if;
 audit:=public.suits_card_integrity_audit('Diamonds',98::smallint,s);
 if not exists(select 1 from jsonb_array_elements(audit->'issues') i where i->>'kind'='card_authenticity_failure' and i->>'card_id'=c1 and i->>'status'='invalid_seal') then
   raise exception 'Integrity audit missed tampered proof';
 end if;

 -- Removing a seal cannot be mistaken for authenticity. A test removes it using
 -- database-owner privilege; player/service roles cannot remove it directly.
 delete from suits_collectibles_private.card_authenticity where card_id=c2;
 if public.suits_card_authenticity_status(c2)->>'status' is distinct from 'missing_seal' then raise exception 'Unsigned card was accepted';end if;
 if u is not null then
   begin
     update public.suits_collectible_cards set owner_user_id=u where card_id=c2;
     raise exception 'Unsigned card was transferred';
   exception when check_violation then
     if sqlerrm is distinct from 'Card transfer unavailable' then raise;end if;
   end;
 end if;
 if public.suits_card_authenticity_status('nonexistent-test-card')->>'status' is distinct from 'not_found' then
   raise exception 'Unknown identity was accepted';
 end if;
end $$;
rollback;
