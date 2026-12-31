import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASE_DECKS,collectionRows,publicCatalogRows,collectionViewRows,collectionOptions,filterCollectionRows,collectionCardMarkup} from './collection-base-decks-v1188.mjs';
import {careerHeroArt} from './suits-live-v1180.mjs';
import {standardRules,start} from './suits-core.mjs';
import {collectibleIdentity} from './diamonds-collector-v1165.mjs';
const owner='fixture-ordinary',josh='fixture-original-owner';
const sorted=xs=>[...xs].sort((a,b)=>a-b);
const fixture=(faction,serial,position,owner_user_id=owner,variant='standard')=>({faction,edition:1,serial,card_position:position,card_count:13,owner_user_id,art_variant:variant,foil_positions:variant==='joshua-relic'?[position]:[],awarded_at:'2026-12-19T00:00:00Z'});
const owned=[fixture('Diamonds',2,13),fixture('Verd',2,13),fixture('Afton Down',2,1)];
const verdHero=['./assets/verd-collector-v1191/13.webp','./assets/verd-collector-v1191/12.webp'];
const joshCards=[fixture('Verd',1,13,josh,'joshua-relic'),fixture('Verd',1,12,josh,'joshua-relic')];
test('each placeholder deck exactly reproduces the actual current 13-card combat deck',()=>{
 for(const [faction,ranks] of Object.entries(BASE_DECKS)){
  const s=start([faction,'Diamonds'],standardRules(),()=>.42),p=s.players[0];
  assert.equal(ranks.length,13);
  assert.deepEqual(sorted(ranks),sorted([...p.hand,...p.deck]),faction);
 }
});
test('catalogue rows are separate from owned cards and cannot have a collector identity',()=>{
 const original=structuredClone(owned),rows=collectionRows(owned);
 assert.deepEqual(owned,original);assert.equal(rows.filter(r=>r.kind==='owned').length,3);assert.equal(rows.filter(r=>r.kind==='base').length,39);
 for(const row of rows.filter(r=>r.kind==='base')){
  assert.equal(row.id,undefined);assert.equal(row.card,undefined);assert.equal(collectibleIdentity(row.rank,row),null);
  assert.doesNotMatch(collectionCardMarkup(row),/data-collector-id|data-deck-serial|collector-foil|Nº /);
  assert.match(collectionCardMarkup(row),/data-action="preview:/);
 }
 assert.equal(collectionRows([]).length,39);
});
test('all six faction filters, finish, edition, rank, and ID search respect real ownership',()=>{
 const rows=collectionRows(owned),opts=collectionOptions(rows);
 assert.deepEqual(opts.factions.map(([f])=>f),['Afton Down','Alien Collective','Boffin','Crystalline','Diamonds','Verd']);
 for(const f of Object.keys(BASE_DECKS))assert.equal(filterCollectionRows(rows,{faction:f}).length,13);
 assert.equal(filterCollectionRows(rows,{faction:'Alien Collective',rank:'unit:106'}).length,7);
 assert.equal(filterCollectionRows(rows,{faction:'Crystalline',rank:'crystal:7'}).length,6);
 assert.equal(filterCollectionRows(rows,{faction:'Boffin',rank:'13'}).length,1);
 assert.equal(filterCollectionRows(rows,{edition:'base'}).length,39);
 assert.equal(filterCollectionRows(rows,{edition:'1'}).length,3);
 assert.equal(filterCollectionRows(rows,{search:'00002'}).length,3);
 assert.ok(filterCollectionRows(rows,{finish:'foil'}).every(r=>r.kind==='owned'));
 assert.ok(filterCollectionRows(rows,{sort:'serial'}).slice(0,3).every(r=>r.kind==='owned'));
});
test('standard Verd users cannot see the Joshua-relic card art or home hero art',()=>{
 const normal=collectionRows(owned).find(r=>r.faction==='Verd');
 assert.doesNotMatch(collectionCardMarkup(normal),/verd-collector-v1170\/13-relic|collector-verd-foil|verd-shofar/);
 assert.deepEqual(careerHeroArt({faction:'Verd'},owned,owner),verdHero);
 assert.deepEqual(careerHeroArt({faction:'Verd'},joshCards,owner),verdHero);
 assert.deepEqual(careerHeroArt({faction:'Verd'},joshCards,null),verdHero);
 const fake=joshCards.map(c=>({...c,serial:2,owner_user_id:owner}));
 assert.deepEqual(careerHeroArt({faction:'Verd'},fake,owner),verdHero);
});
test('only entitled equipped original Verd artwork appears; placeholder and card swaps cannot masquerade as it',()=>{
 assert.deepEqual(careerHeroArt({faction:'Verd'},joshCards,josh),['./assets/verd-collector-v1170/13-relic.webp','./assets/verd-collector-v1170/12.webp']);
 assert.deepEqual(careerHeroArt({faction:'Verd',cardSelections:{13:null,12:null}},joshCards,josh),verdHero);
 assert.match(collectionCardMarkup(collectionRows(joshCards).find(r=>r.rank===13&&r.kind==='owned')),/13-relic\.webp/);
 const h=readFileSync('collection-v1165.html','utf8');
 assert.match(h,/inspector\.open\(entry.row,entry.ctx,entry.owned/);
 assert.match(h,/row.kind==='owned'\?collection\.forFaction/);
 assert.match(h,/collectionViewRows\(collection.decks,view\)/);
 const menu=readFileSync('accounts-v070.html','utf8');
 assert.match(menu,/getOwnedCards:\(\)=>diamondCollection\.allForOwner\(profile\.accountUid\)/);
});

test('catalog exposes exactly the six public standard factions by design, never ownership or relic entitlement',()=>{
 const rows=publicCatalogRows();assert.equal(rows.length,59);
 for(const [f,n] of Object.entries({'Diamonds':13,'Verd':13,'Afton Down':13,'Boffin':13,'Alien Collective':3,'Crystalline':4})){const group=filterCollectionRows(rows,{faction:f});assert.equal(group.length,n);assert.equal(new Set(group.map(r=>r.rankKey)).size,n)}
 for(const row of rows){assert.equal(row.card,undefined);assert.equal(row.id,undefined);assert.equal(row.finish,'standard');assert.doesNotMatch(collectionCardMarkup(row),/data-collector-id|data-deck-serial|13-relic\.webp|collector-foil/)}
 const slots=Array.from({length:13},(_,i)=>fixture('Alien Collective',2,i+1));const crystals=Array.from({length:13},(_,i)=>fixture('Crystalline',2,i+1));const physical=collectionViewRows([...owned,...slots,...crystals],'owned');assert.equal(physical.length,29);assert.equal(new Set(physical.map(r=>r.id)).size,29);assert.equal(collectionViewRows([], 'owned').length,0);assert.equal(collectionViewRows(joshCards,'catalog').length,59);assert.equal(collectionViewRows(joshCards,'owned').length,2);
});
