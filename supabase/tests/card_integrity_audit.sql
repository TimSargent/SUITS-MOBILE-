-- Run only against an isolated, fully migrated SUITS PostgreSQL/Supabase database.
-- Example: psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/card_integrity_audit.sql
-- All fixtures and mutations are rolled back. Expect one duplicate_mint and one
-- identity_mutation SUITS_CARD_INTEGRITY_AUDIT entry in the database logs.
begin;
do $$
declare s1 integer; s2 integer; reason text; r jsonb; c integer; account_id uuid;
begin
 if has_function_privilege('anon','public.suits_card_integrity_audit(text,smallint,integer)','EXECUTE')
 or has_function_privilege('authenticated','public.suits_card_integrity_audit(text,smallint,integer)','EXECUTE')
 or not has_function_privilege('service_role','public.suits_card_integrity_audit(text,smallint,integer)','EXECUTE') then
   raise exception 'Audit RPC must be service-role only';
 end if;
 select n into s1 from generate_series(99999,1,-1) n
  where not exists(select 1 from public.suits_collectible_decks d where d.faction='Diamonds' and d.edition=99 and d.serial=n) limit 1;
 select n into s2 from generate_series(s1-1,1,-1) n
  where not exists(select 1 from public.suits_collectible_decks d where d.faction='Diamonds' and d.edition=99 and d.serial=n) limit 1;
 if s1 is null or s2 is null then raise exception 'No available test serials';end if;
 insert into public.suits_collectible_decks(faction,edition,serial,owner_user_id,card_count,original_signup_at)
 values('Diamonds',99,s1,null,13,now()),('Diamonds',99,s2,null,13,now());
 r:=public.suits_card_integrity_audit('Diamonds',99::smallint,s1);
 if r->>'ok'<>'true' or (r->>'registered_cards')::int<>13 then
   raise exception 'New deck did not reconcile: %',r;
 end if;
 r:=public.suits_card_integrity_audit('Diamonds',99::smallint,s2);
 if r->>'ok'<>'true' or (r->>'registered_cards')::int<>13 then
   raise exception 'Legitimate duplicate rank, new serial did not reconcile: %',r;
 end if;

 -- Duplicate the full permanent identity (even an ON CONFLICT caller must be rejected).
 begin
   insert into public.suits_collectible_cards(faction,edition,serial,card_position,owner_user_id,original_signup_at,awarded_at,foil_positions,foil_awarded_at,art_variant)
   select faction,edition,serial,card_position,owner_user_id,original_signup_at,awarded_at,foil_positions,foil_awarded_at,art_variant
   from public.suits_collectible_cards where faction='Diamonds' and edition=99 and serial=s1 and card_position=13
   on conflict (faction,edition,serial,card_position) do nothing;
   raise exception 'Duplicate mint was silently accepted';
 exception when unique_violation then
   get stacked diagnostics reason=constraint_name;
   if reason is distinct from 'suits_card_identity_guard' then raise exception 'Expected audited identity guard, got %',reason;end if;
 end;

 begin
   update public.suits_collectible_cards set serial=s2 where faction='Diamonds' and edition=99 and serial=s1 and card_position=13;
   raise exception 'Identity mutation was accepted';
 exception when check_violation then
   if sqlerrm<>'Serialized card identity cannot be changed' then raise;end if;
 end;

 -- Owner updates preserve identity; optional test runs when an account is present.
 select user_id into account_id from public.suits_accounts limit 1;
 if account_id is not null then
   update public.suits_collectible_cards set owner_user_id=account_id
    where faction='Diamonds' and edition=99 and serial=s1 and card_position=13;
 end if;

 -- Updating the parent's cosmetic metadata is not a mint or transfer.
 update public.suits_collectible_decks set foil_positions=array[13]::smallint[],foil_awarded_at=now()
 where faction='Diamonds' and edition=99 and serial=s1;
 select count(*) into c from public.suits_collectible_cards
 where faction='Diamonds' and edition=99 and serial=s1 and card_position=13
 and foil_positions=array[13]::smallint[] and owner_user_id is not distinct from account_id;
 if c<>1 then raise exception 'Foil refresh changed the card or its owner';end if;
 r:=public.suits_card_integrity_audit('Diamonds',99::smallint,s1);
 if r->>'ok'<>'true' or (r->>'registered_cards')::int<>13 then
   raise exception 'Post-rejection integrity audit failed: %',r;
 end if;

 -- A second recorded issuance is reported independently of the card table's uniqueness.
 insert into suits_collectibles_private.card_provenance(faction,edition,serial,card_position,owner_name,event_kind,recorded_at)
 values('Diamonds',99,s1,13,null,'issued',now());
 r:=public.suits_card_integrity_audit('Diamonds',99::smallint,s1);
 if r->>'ok'<>'false' or not exists(
   select 1 from jsonb_array_elements(r->'issues') i
   where i->>'kind'='unexpected_issuance_history' and (i->>'issuances')::int=2
 ) then raise exception 'Audit missed repeat issuance history: %',r;end if;
end $$;
rollback;
