-- Run only against an isolated, empty PostgreSQL CI database (never production).
\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create schema auth;
create schema suits_collectibles_private;
create schema suits_appearance_private;
create table auth.users(id uuid primary key,created_at timestamptz not null,email_confirmed_at timestamptz,is_anonymous boolean);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.uid',true),'')::uuid$$;
create table public.suits_collectible_decks(
 faction text,edition smallint,serial integer,owner_user_id uuid,card_count integer,original_signup_at timestamptz,
 awarded_at timestamptz not null default now(),foil_positions smallint[] not null default '{}',foil_awarded_at timestamptz,art_variant text not null default 'standard',
 primary key(faction,edition,serial),unique(owner_user_id,faction,edition)
);
create table public.suits_collectible_cards(
 faction text,edition smallint,serial integer,card_position smallint,owner_user_id uuid,card_count integer default 13,
 original_signup_at timestamptz,awarded_at timestamptz,foil_positions smallint[] not null default '{}',foil_awarded_at timestamptz,art_variant text,
 card_id text generated always as ((case faction when 'Diamonds' then 'DIA' when 'Afton Down' then 'AFTON' when 'Alien Collective' then 'ALIENCOLLECTIVE' else upper(faction) end)||'-'||lpad(edition::text,2,'0')||'-'||lpad(serial::text,5,'0')||'-'||lpad(card_position::text,2,'0')) stored unique,
 primary key(faction,edition,serial,card_position)
);
create function suits_collectibles_private.issue_individual_cards() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.suits_collectible_cards(faction,edition,serial,card_position,owner_user_id,original_signup_at,awarded_at,foil_positions,foil_awarded_at,art_variant)
 select new.faction,new.edition,new.serial,p,new.owner_user_id,new.original_signup_at,new.awarded_at,
 case when p=any(new.foil_positions) then array[p::smallint] else '{}'::smallint[] end,
 case when p=any(new.foil_positions) then new.foil_awarded_at end,new.art_variant
 from generate_series(1,new.card_count::integer) p
 on conflict(faction,edition,serial,card_position) do update set foil_positions=excluded.foil_positions,foil_awarded_at=excluded.foil_awarded_at,art_variant=excluded.art_variant;
 return new;
end $$;
create trigger issue_cards after insert or update of foil_positions,foil_awarded_at,art_variant on public.suits_collectible_decks for each row execute function suits_collectibles_private.issue_individual_cards();
create table public.suits_deck_loadouts(user_id uuid primary key,data jsonb);
create table suits_collectibles_private.match_card_slots(mode text,match_id text,owner_user_id uuid,faction text,card_position integer,edition smallint,serial integer,primary key(mode,match_id,owner_user_id,faction,card_position));
create table public.suits_pvp_matches(id uuid primary key,p1 uuid,p2 uuid,state jsonb,version integer,status text);
create table public.suits_table_matches(id uuid primary key,state jsonb,version integer,status text);
create function suits_collectibles_private.legacy_rank(v integer) returns integer language sql immutable as $$select case when v between 2 and 14 then v when v<=-1000000 and ((-v::bigint-1000000)%32000)/32 between 2 and 14 then (((-v::bigint-1000000)%32000)/32)::integer end$$;
create function suits_collectibles_private.legacy_origin(v integer,f text) returns text language sql immutable as $$select case when v<=-1000000 then (array['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline','Mimics','Vanguard'])[((-v::bigint-1000000)%32/4+1)::integer] else f end$$;

insert into auth.users select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,now()+i*interval '1 second',now(),false from generate_series(1,23)i;
insert into public.suits_collectible_decks(faction,edition,serial,owner_user_id,card_count,original_signup_at)
select f,1,row_number() over(partition by f order by u.created_at),u.id,13,u.created_at from auth.users u cross join unnest(array['Diamonds','Afton Down','Boffin','Alien Collective','Crystalline']) f;
insert into public.suits_collectible_decks(faction,edition,serial,owner_user_id,card_count,original_signup_at,foil_positions,foil_awarded_at,art_variant)
select 'Verd',1,1,id,13,created_at,array[1,11,12,13]::smallint[],now(),'joshua-relic' from auth.users order by created_at limit 1;
update public.suits_collectible_cards set owner_user_id='00000000-0000-4000-8000-000000000009' where faction='Afton Down' and serial=1 and card_position=1;
create temporary table initial_cards as select * from public.suits_collectible_cards;
\ir verd-serialization-v1201.sql
do $$
begin
 if (select count(*) from public.suits_collectible_cards)<>1794 then raise exception 'Expected 1794 identical-base cards'; end if;
 if (select count(*) from public.suits_collectible_decks where faction='Verd')<>23 then raise exception 'Expected 23 Verd founders';end if;
 if exists(select * from initial_cards except select * from public.suits_collectible_cards) then raise exception 'Existing or traded item changed';end if;
 if (select count(*) from public.suits_collectible_cards where faction='Verd' and cardinality(foil_positions)>0)<>4 then raise exception 'Unexpected foil grant';end if;
end $$;
\ir verd-serialization-v1201.sql
do $$begin if (select count(*) from public.suits_collectible_cards)<>1794 then raise exception 'Migration is not idempotent';end if;end$$;
insert into auth.users values ('00000000-0000-4000-8000-000000000024',now(),now(),false);
insert into public.suits_collectible_decks(faction,edition,serial,owner_user_id,card_count,original_signup_at)
values('Diamonds',1,24,'00000000-0000-4000-8000-000000000024',13,now());
do $$begin
 if (select count(*) from public.suits_collectible_cards where faction='Verd' and serial=24 and cardinality(foil_positions)=0)<>13 then raise exception 'Future issuance failed';end if;
end$$;

-- Test only a new match with an exact snapshot. Two distinguishable crystals
-- have stable physical IDs through growth; duplicate bases remain unidentified.
select suits_collectibles_private.snapshot_cards('00000000-0000-4000-8000-000000000002','warfare','10000000-0000-4000-8000-000000000001','Crystalline');
insert into public.suits_pvp_matches values (
 '10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001',
 '{"round":1,"players":[{"faction":"Crystalline","played":[502,523,470]},{"faction":"Diamonds","played":[]}]}',1,'active');
select set_config('fixture.uid','00000000-0000-4000-8000-000000000001',true);
do $$declare observed jsonb;
begin
 observed:=suits_appearance_private.revealed_cards('warfare','10000000-0000-4000-8000-000000000001');
 if jsonb_array_length(observed->'slots')<>2 then raise exception 'Unexpected reveal count: %',observed;end if;
 if observed->'slots'->0->'appearance'->>'card_id'<>'CRYSTALLINE-01-00002-12' or observed->'slots'->1->'appearance'->>'card_id'<>'CRYSTALLINE-01-00002-13' then raise exception 'Incorrect physical identity: %',observed; end if;
end$$;
rollback;
