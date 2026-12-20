// Build a disposable PostgreSQL fixture from the actual collector migrations.
// Run only against a NEW empty test database, never production.
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
const prefix=(name,marker)=>{const src=read(name),i=src.indexOf(marker);if(i<0)throw Error('Missing migration marker: '+name);return src.slice(0,i)};
const sql=[String.raw`
begin;
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create table auth.users(id uuid primary key, created_at timestamptz not null default now(), email_confirmed_at timestamptz,is_anonymous boolean not null default false);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated;
create table public.suits_accounts(user_id uuid primary key references auth.users(id),screen_name text not null);
create table public.suits_deck_loadouts(user_id uuid primary key,data jsonb not null);
create table public.suits_pvp_matches(id uuid primary key,p1 uuid,p2 uuid,status text,state jsonb);
create table public.suits_table_matches(id uuid primary key,status text,state jsonb);
insert into auth.users(id,email_confirmed_at,is_anonymous) values
 ('11111111-1111-4111-8111-111111111111',now(),false),
 ('22222222-2222-4222-8222-222222222222',now(),false),
 ('33333333-3333-4333-8333-333333333333',null,false),
 ('44444444-4444-4444-8444-444444444444',now(),true);
insert into public.suits_accounts select id,'fixture-'||left(id::text,1) from auth.users;
`,
...[
 '20261217095803_diamond_collectible_deck_registry_and_initial_awards.sql',
 '20261217162727_collectible_card_deployment_observations.sql',
 '20261217170925_collectible_deck_foil_finishes.sql',
 '20261217174327_verd_collectible_court_and_relic_variant.sql',
 '20261217174433_verd_emerald_ace_foil.sql',
 '20261217210609_automatic_verified_diamond_serials.sql',
 '20261218034449_afton_down_first_edition_serials.sql'
].map(read),
prefix('20261218041629_serialized_card_legacy_and_provenance.sql','-- Finalized duel records.'),
'alter table suits_collectibles_private.card_legacy_rounds add column comeback_win boolean not null default false;',
read('20261218063712_individual_card_ownership_and_equipped_match_slots.sql'),
read('20261218064027_lock_warfare_challenger_selected_card_loadout.sql'),
read('20261219203500_boffin_first_edition.sql'),
String.raw`
do $$begin
 if (select count(*) from public.suits_collectible_decks where faction='Boffin')<>2 then raise exception 'eligible backfill'; end if;
 if (select count(*) from public.suits_collectible_cards where faction='Boffin')<>26 then raise exception 'individual issuance'; end if;
 if (select count(*) from suits_collectibles_private.card_provenance where faction='Boffin' and event_kind='issued')<>26 then raise exception 'provenance'; end if;
 if exists(select 1 from public.suits_collectible_cards c join public.suits_collectible_decks d on d.owner_user_id=c.owner_user_id and d.faction='Diamonds' where c.faction='Boffin' and (c.serial<>d.serial or c.card_id<>'BOFFIN-01-'||lpad(c.serial::text,5,'0')||'-'||lpad(c.card_position::text,2,'0') or cardinality(c.foil_positions)<>0)) then raise exception 'serial or foil mismatch';end if;
end $$;
-- Verified signup triggers mint exactly one set; unverified/anonymous users do not.
update auth.users set email_confirmed_at=now() where id='33333333-3333-4333-8333-333333333333';
update auth.users set email_confirmed_at=now() where id='33333333-3333-4333-8333-333333333333';
do $$begin
 if (select count(*) from public.suits_collectible_decks where faction='Boffin')<>3 or (select count(*) from public.suits_collectible_cards where faction='Boffin')<>39 then raise exception 'verification issuance or duplication';end if;
 if exists(select 1 from public.suits_collectible_cards where faction='Boffin' and owner_user_id='44444444-4444-4444-8444-444444444444') then raise exception 'anonymous issuance';end if;
end $$;
-- Server-granted foil remains per position; an existing card's identity is unchanged.
update public.suits_collectible_decks set foil_positions=array[1,13]::smallint[],foil_awarded_at=now() where faction='Boffin' and serial=1;
do $$begin
 if (select count(*) from public.suits_collectible_cards where faction='Boffin' and serial=1 and cardinality(foil_positions)>0)<>2 then raise exception 'foil entitlement';end if;
end $$;
select suits_collectibles_private.snapshot_cards('11111111-1111-4111-8111-111111111111','tables','fixture-table','Boffin');
select suits_collectibles_private.snapshot_cards('22222222-2222-4222-8222-222222222222','tables','fixture-table','Boffin');
do $$begin
 if (select count(*) from suits_collectibles_private.match_card_slots where match_id='fixture-table' and faction='Boffin' and serial is not null)<>26 then raise exception 'snapshot';end if;
end $$;
select suits_collectibles_private.capture_tables('fixture-table',
 '{"winner":"11111111-1111-4111-8111-111111111111","draw":false,"players":[{"id":"11111111-1111-4111-8111-111111111111","faction":"Boffin"},{"id":"22222222-2222-4222-8222-222222222222","faction":"Boffin"}],"history":[{"round":1,"players":[{"id":"11111111-1111-4111-8111-111111111111","cards":[14,11,2],"life":20},{"id":"22222222-2222-4222-8222-222222222222","cards":[3,4,5],"life":0}],"attacks":[{"from":"11111111-1111-4111-8111-111111111111","to":"22222222-2222-4222-8222-222222222222","damage":8}],"damage":{"11111111-1111-4111-8111-111111111111":0,"22222222-2222-4222-8222-222222222222":8}}]}'::jsonb,now());
do $$begin
 if (select count(*) from suits_collectibles_private.card_legacy_rounds where match_id='fixture-table' and faction='Boffin' and outcome='win')<>3 or (select count(*) from suits_collectibles_private.card_legacy_rounds where match_id='fixture-table' and faction='Boffin' and outcome='loss')<>3 then raise exception 'Tables outcome';end if;
end $$;
-- Test an owned card event with RLS and prohibit an unrelated account's card read.
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
insert into public.suits_collectible_card_events(faction,edition,serial,card_position,owner_user_id,mode,match_id,round_no)
 values('Boffin',1,1,1,'11111111-1111-4111-8111-111111111111','tables','fixture-table',1);
do $$begin
 if (select count(*) from public.suits_collectible_cards where faction='Boffin')<>13 then raise exception 'RLS ownership';end if;
end $$;
reset role;
rollback;
`];
process.stdout.write(sql.join('\n'));
