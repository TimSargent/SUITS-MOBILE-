// Run against an entirely disposable PostgreSQL (PGlite) instance.
// npm install --no-save --no-package-lock @electric-sql/pglite@0.6.4
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {PGlite}=await import(process.env.PGLITE_MODULE?pathToFileURL(process.env.PGLITE_MODULE):'@electric-sql/pglite');
const db=new PGlite();
const migration=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
const old=migration('20261218041629_serialized_card_legacy_and_provenance.sql');
const slots=migration('20261218063712_individual_card_ownership_and_equipped_match_slots.sql');
const dbq=async(s,args=[]) => (await db.query(s,args)).rows;
const run=async(s,args=[])=>db.query(s,args);
const U=Array.from({length:6},(_,i)=>'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'));
const F=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
const M='10000000-0000-4000-8000-000000000001';
try{
 await db.exec(`
 create role anon;create role authenticated;create schema auth;create schema suits_collectibles_private;create schema suits_dev_private;create schema suits_appearance_private;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table public.suits_collectible_decks(faction text,edition smallint,serial integer,primary key(faction,edition,serial));
 create table public.suits_collectible_cards(faction text,edition smallint,serial integer,card_position smallint,owner_user_id uuid,card_id text,card_count integer default 13,foil_positions integer[] default '{}',art_variant text,primary key(faction,edition,serial,card_position));
 create table public.suits_collectible_card_events(faction text constraint suits_collectible_card_events_faction_check check(faction in ('Diamonds','Verd','Afton Down','Boffin')),edition smallint,serial integer,card_position smallint,owner_user_id uuid,mode text,match_id text,round_no smallint);
 create table public.suits_deck_loadouts(user_id uuid primary key,data jsonb);
 create table public.suits_pvp_matches(id uuid primary key,p1 uuid,p2 uuid,state jsonb,status text,version integer default 1,created_at timestamptz default now(),updated_at timestamptz default now());
 create table public.suits_table_matches(id uuid primary key,state jsonb,status text,version integer default 1,updated_at timestamptz default now());
 create table public.suits_matches(user_id uuid,match_id text,payload jsonb);
 create table suits_dev_private.match_replays(user_id uuid,match_id uuid,receipt jsonb,received_at timestamptz default now());
 create table suits_dev_private.solo_attempts(user_id uuid,match_id uuid,started_at timestamptz);
 create function suits_collectibles_private.capture_duel(text,text,uuid[],jsonb,jsonb,jsonb,integer,timestamptz,timestamptz) returns void language plpgsql as $$begin end$$;
 create function suits_collectibles_private.capture_tables(text,jsonb,timestamptz) returns void language plpgsql as $$begin end$$;
 `);
 await db.exec(old.slice(old.indexOf('create table suits_collectibles_private.card_legacy_rounds'),old.indexOf('create table suits_collectibles_private.deck_provenance')));
 await db.exec('alter table suits_collectibles_private.card_legacy_rounds add column comeback_win boolean not null default false;');
 await db.exec(old.slice(old.indexOf('create function suits_collectibles_private.legacy_rank'),old.indexOf('revoke all on function suits_collectibles_private.legacy_rank'))); 
 await db.exec(slots.slice(slots.indexOf('create table suits_collectibles_private.match_card_slots'),slots.indexOf('create function suits_collectibles_private.snapshot_cards')));
 await db.exec(migration('20261229030820_physical_card_legacy_identity.sql'));
 await db.exec(`
 create trigger snap_pvp after insert or update of status on public.suits_pvp_matches for each row execute function suits_collectibles_private.snapshot_online_cards();
 create trigger snap_table after insert or update of status on public.suits_table_matches for each row execute function suits_collectibles_private.snapshot_online_cards();
 create trigger legacy_pvp after insert or update of status on public.suits_pvp_matches for each row execute function suits_collectibles_private.collect_legacy();
 create trigger legacy_table after insert or update of status on public.suits_table_matches for each row execute function suits_collectibles_private.collect_legacy();
 create trigger legacy_solo after insert or update of receipt on suits_dev_private.match_replays for each row execute function suits_collectibles_private.collect_legacy();
 create trigger legacy_solo2 after insert or update of payload on public.suits_matches for each row execute function suits_collectibles_private.collect_legacy();
 `);
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  const f=F[j],serial=i+1;await run('insert into public.suits_collectible_decks values($1,1,$2)',[f,serial]);
  await run("insert into public.suits_collectible_cards(faction,edition,serial,card_position,owner_user_id,card_id) select $1::text,1,$2::integer,x,$3::uuid,$1::text||':'||$2::integer::text||':'||x from generate_series(1,13) x",[f,serial,U[i]]);
 }
 // A custom-loadout-selected replacement copy in position 2; the snapshot
 // must retain it even after ownership and active selection change.
 await run("insert into public.suits_collectible_decks values('Alien Collective',1,99)");
 await run("insert into public.suits_collectible_cards(faction,edition,serial,card_position,owner_user_id,card_id) values('Alien Collective',1,99,2,$1,'replacement')",[U[0]]);
 await run('insert into public.suits_deck_loadouts values($1,$2)',[U[0],{active:'starter',decks:[{id:'custom',faction:F[4],cardSelections:{2:'replacement'}}]}]);
 const roster=[{faction:F[4],played:[]},{faction:F[4],played:[]}];
 const active={cfg:{physicalIdentity:1},players:roster,cardLoadoutIds:['custom','starter'],round:1};
 await run("insert into public.suits_pvp_matches(id,p1,p2,state,status) values($1,$2,$3,$4,'active')",[M,U[0],U[1],active]);
 const snap=await dbq("select owner_user_id,card_position,serial from suits_collectibles_private.match_card_slots where match_id=$1 order by owner_user_id,card_position",[M]);assert.equal(snap.length,26);assert.equal(snap[1].serial,99);
 await run("update public.suits_collectible_cards set owner_user_id=$1 where card_id='replacement'",[U[2]]);
 const E=(seat,position,faction,rank,extra={})=>({seat,position,faction,rank,deployed:true,combatValue:faction===F[4]?rank-100:faction===F[5]?Math.floor((rank-400)/10):rank===14?11:Math.min(rank,10),abilities:[],...extra});
 const a=E(0,1,F[4],106),b=E(0,2,F[4],106),c=E(1,1,F[4],106);
 const raw=-(1000000+(1000+2)*32000+106*32+4*4);
 active.players[0].played=[raw];await run("update public.suits_pvp_matches set state=$2 where id=$1",[M,active]);
 await run("select set_config('request.jwt.claim.sub',$1,false)",[U[1]]);
 const appearance=(await dbq("select suits_appearance_private.revealed_cards('warfare',$1) as v",[M]))[0].v;
 assert.equal(appearance.slots[0].appearance.serial,99);assert.equal(appearance.slots[0].appearance.card_position,2);
 await run("select set_config('request.jwt.claim.sub',$1,false)",[U[5]]);
 assert.equal((await dbq("select suits_appearance_private.revealed_cards('warfare',$1) as v",[M]))[0].v,null);
 await run("select set_config('request.jwt.claim.sub',$1,false)",[U[0]]);
 assert.equal((await dbq("select public.suits_card_observation_allowed('Alien Collective',1::smallint,99,2::smallint,'warfare',$1) v",[M]))[0].v,true);
 assert.equal((await dbq("select public.suits_card_observation_allowed('Alien Collective',1::smallint,1,1::smallint,'warfare','missing') v"))[0].v,false);
 const log=[{round:1,physicalLegacy:[a,b,c,b,E(0,8,F[4],106),E(1,1,F[5],470)]}];
 await run("update public.suits_pvp_matches set state=$2,status='finished' where id=$1",[M,{...active,log,winner:0}]);
 const got=await dbq("select serial,card_position,deployed,outcome from suits_collectibles_private.card_legacy_rounds where match_id=$1 order by serial,card_position",[M]);
 assert.deepEqual(got.map(x=>[x.serial,x.card_position,x.outcome]),[[1,1,'win'],[2,1,'loss'],[99,2,'win']]);
 const audit=(await dbq("select reported,mapped,unresolved,duplicates from suits_collectibles_private.physical_legacy_audit where match_id=$1",[M]))[0];
 assert.deepEqual(audit,{reported:6,mapped:3,unresolved:2,duplicates:1});
 // Exact repeats do not increment the durable ledger.
 await run("select suits_collectibles_private.capture_physical_rounds('warfare',$1,$2,$3,$4,0,now())",[M,[U[0],U[1]],[F[4],F[4]],log]);
 assert.equal((await dbq("select count(*)::int n from suits_collectibles_private.card_legacy_rounds where match_id=$1",[M]))[0].n,3);
 // The real snapshot/capture functions cover every faction and solo mode.
 for(let j=0;j<F.length;j++)for(const mode of ['career','competitive','practice']){
  const mid='20000000-0000-4000-8000-'+String(j*3+['career','competitive','practice'].indexOf(mode)+1).padStart(12,'0');
  const rank=j===4?106:j===5?470:14;
  await run('select suits_collectibles_private.snapshot_cards($1,$2,$3,$4)',[U[j],mode,mid,F[j]]);
  const receipt={physicalIdentity:1,mode,factions:[F[j],F[j]],winner:0,rounds:[{round:1,physicalLegacy:[E(0,1,F[j],rank),E(1,1,F[j],rank)]}]};
  await run('insert into suits_dev_private.match_replays(user_id,match_id,receipt) values($1,$2,$3)',[U[j],mid,receipt]);
  await run('insert into public.suits_matches values($1,$2,$3)',[U[j],mid,{roundLog:receipt.rounds}]);
  assert.equal((await dbq('select count(*)::int n from suits_collectibles_private.card_legacy_rounds where match_id=$1',[mid]))[0].n,1);
 }
 // Production trigger path for five physical seats, including Crystalline.
 const T='30000000-0000-4000-8000-000000000001',players=F.slice(1).map((f,i)=>({id:U[i],faction:f,played:[]}));
 const table={physicalIdentity:1,players,round:1};
 await run("insert into public.suits_table_matches(id,state,status) values($1,$2,'active')",[T,table]);
 assert.equal((await dbq('select count(*)::int n from suits_collectibles_private.match_card_slots where match_id=$1',[T]))[0].n,65);
 const entries=players.map((p,i)=>E(i,1,p.faction,p.faction===F[4]?106:p.faction===F[5]?471:14));
 await run("update public.suits_table_matches set status='finished',state=$2 where id=$1",[T,{...table,winner:U[4],history:[{round:1,physicalLegacy:entries}]}]);
 assert.equal((await dbq('select count(*)::int n from suits_collectibles_private.card_legacy_rounds where match_id=$1',[T]))[0].n,5);
 // Missing snapshot must never be attributed to a card currently owned.
 await run("select suits_collectibles_private.capture_physical_rounds('career','missing',$1,$2,$3,0,now())",[[U[0],null],[F[4],F[4]],[{round:1,physicalLegacy:[a]}]]);
 assert.equal((await dbq("select unresolved from suits_collectibles_private.physical_legacy_audit where match_id='missing'"))[0].unresolved,1);
 assert.equal((await dbq("select count(*)::int n from suits_collectibles_private.card_legacy_rounds where match_id='missing'"))[0].n,0);
 console.log('SQL fixture passed: all six factions, 18 solo modes, Warfare custom selection and trade, mirrored aliens, 5-seat Tables, exact revealed appearance, private audit, duplicates, missing snapshot.');
}finally{await db.close();}
