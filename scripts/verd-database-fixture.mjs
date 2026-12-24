// Disposable PostgreSQL regression, derived from the actual existing database
// migrations. Never run against production. All fixture data is fictional.
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const previous=execFileSync(process.execPath,[fileURLToPath(new URL('./boffin-database-fixture.mjs',import.meta.url))],{encoding:'utf8',maxBuffer:10*1024*1024});
if(!/rollback;\s*$/.test(previous))throw Error('Unexpected fixture transaction');
const migrations=new URL('../supabase/migrations/',import.meta.url);
const committed=readdirSync(migrations).filter(f=>f.endsWith('_verd_first_edition_serials.sql'));
if(committed.length>1)throw Error('Duplicate Verd issuance migrations');
const migration=readFileSync(committed.length?new URL(committed[0],migrations):new URL('./verd-first-edition-issuance.sql',import.meta.url),'utf8');
const setup=String.raw`
-- Seed one special founder Verd deck using the already-issued Diamond serial.
insert into public.suits_collectible_decks(faction,edition,serial,owner_user_id,card_count,original_signup_at,art_variant,foil_positions,foil_awarded_at)
select 'Verd',1,d.serial,d.owner_user_id,13,d.original_signup_at,'joshua-relic',array[1,11,12,13]::smallint[],now()
from public.suits_collectible_decks d where d.faction='Diamonds' and d.edition=1 and d.serial=1;
-- Exercise a legitimate existing transfer. No new starter can take it back.
update public.suits_collectible_cards set owner_user_id=(select owner_user_id from public.suits_collectible_decks where faction='Diamonds' and edition=1 and serial=2)
where faction='Verd' and edition=1 and serial=1 and card_position=1;
select suits_collectibles_private.snapshot_cards(
 (select owner_user_id from public.suits_collectible_decks where faction='Diamonds' and edition=1 and serial=2),
 'career','verd-before-backfill','Verd');
create temp table fixture_verd_before_deck as select * from public.suits_collectible_decks where faction='Verd';
create temp table fixture_verd_before_cards as select * from public.suits_collectible_cards where faction='Verd';
create temp table fixture_verd_before_history as select * from suits_collectibles_private.card_provenance where faction='Verd';
create temp table fixture_verd_before_slots as select * from suits_collectibles_private.match_card_slots where match_id='verd-before-backfill';
`;
const checks=String.raw`
do $$begin
 if (select count(*) from public.suits_collectible_decks where faction='Verd')<>3 then raise exception 'Missing existing starter entitlement';end if;
 if (select count(*) from public.suits_collectible_cards where faction='Verd')<>39 then raise exception 'Missing individual identifiers';end if;
 if (select count(distinct card_id) from public.suits_collectible_cards where faction='Verd')<>39 then raise exception 'Duplicate identifiers';end if;
 if exists(select 1 from public.suits_collectible_decks v join public.suits_collectible_decks d on d.owner_user_id=v.owner_user_id and d.faction='Diamonds' and d.edition=1
     where v.faction='Verd' and (v.serial<>d.serial or v.original_signup_at<>d.original_signup_at)) then raise exception 'Wrong account serial';end if;
 if exists(select 1 from public.suits_collectible_cards where faction='Verd' and serial<>1 and (cardinality(foil_positions)>0 or art_variant<>'standard')) then raise exception 'Unexpected starter finish';end if;
 if exists(select * from fixture_verd_before_deck except select * from public.suits_collectible_decks where faction='Verd') then raise exception 'Relic deck altered';end if;
 if exists(select * from fixture_verd_before_cards except select * from public.suits_collectible_cards where faction='Verd') then raise exception 'Relic card ownership, finish or art altered';end if;
 if exists(select * from fixture_verd_before_history except select * from suits_collectibles_private.card_provenance where faction='Verd') then raise exception 'Relic history altered';end if;
 if exists(select * from fixture_verd_before_slots except select * from suits_collectibles_private.match_card_slots where match_id='verd-before-backfill') then raise exception 'Active match slot altered';end if;
 if (select count(*) from suits_collectibles_private.card_provenance where faction='Verd' and event_kind='issued')<>39 then raise exception 'Missing or duplicate provenance';end if;
 if (select count(*) from public.suits_collectible_cards where faction='Verd' and serial=1 and cardinality(foil_positions)>0)<>4 then raise exception 'Relic foils changed';end if;
 if has_function_privilege('authenticated','suits_collectibles_private.award_verd_from_diamond()','EXECUTE') or has_function_privilege('anon','suits_collectibles_private.award_verd_from_diamond()','EXECUTE') then raise exception 'Public issuance function';end if;
end $$;
`;
const future=String.raw`
-- Re-run verification and account claim paths: no duplicates and no
-- anonymous/unverified minting. An email-verified account without a callsign
-- receives cards only once its server-owned account row is created.
insert into auth.users(id,created_at,email_confirmed_at,is_anonymous) values
 ('55555555-5555-4555-8555-555555555555',now(),null,false),
 ('66666666-6666-4666-8666-666666666666',now(),now(),false);
insert into public.suits_accounts(user_id,screen_name) values ('55555555-5555-4555-8555-555555555555','fixture-five');
do $$begin
 if (select count(*) from public.suits_collectible_decks where faction='Verd')<>3 then raise exception 'Unverified or unclaimed issuance';end if;
end $$;
update auth.users set email_confirmed_at=now() where id='55555555-5555-4555-8555-555555555555';
update auth.users set email_confirmed_at=now() where id='55555555-5555-4555-8555-555555555555';
insert into public.suits_accounts values ('66666666-6666-4666-8666-666666666666','fixture-six');
do $$begin
 if (select count(*) from public.suits_collectible_decks where faction='Verd')<>5 then raise exception 'Future verified signup issuance';end if;
 if (select count(*) from public.suits_collectible_cards where faction='Verd')<>65 then raise exception 'Future card issuance';end if;
 if (select count(*) from suits_collectibles_private.card_provenance where faction='Verd' and event_kind='issued')<>65 then raise exception 'Future provenance';end if;
 if exists(select 1 from public.suits_collectible_decks v join public.suits_collectible_decks d on d.owner_user_id=v.owner_user_id and d.faction='Diamonds' and d.edition=1
 where v.faction='Verd' and v.serial<>d.serial) then raise exception 'Future wrong signup serial';end if;
 if exists(select 1 from public.suits_collectible_cards where faction='Verd' and owner_user_id='44444444-4444-4444-8444-444444444444') then raise exception 'Anonymous issuance';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','55555555-5555-4555-8555-555555555555',true);
do $$begin
 if (select count(*) from public.suits_collectible_cards where faction='Verd')<>13 then raise exception 'RLS owner read';end if;
 if (select count(*) from public.suits_collectible_cards where faction='Verd' and owner_user_id<>'55555555-5555-4555-8555-555555555555')<>0 then raise exception 'Foreign cards visible';end if;
end $$;
reset role;
rollback;
`;
process.stdout.write([previous.replace(/rollback;\s*$/,''),setup,migration,checks,migration,checks,future].join('\n'));
