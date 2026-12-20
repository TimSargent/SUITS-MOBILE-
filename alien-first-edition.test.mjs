import test from 'node:test';
import assert from 'node:assert/strict';
import {createDiamondCollection,collectibleIdentity,rankForCard,resolveCardSelection,ALIEN_COLLECTIBLE_RANKS} from './diamonds-collector-v1165.mjs';
import {collectionRows,collectionCardMarkup,filterCollectionRows} from './collection-base-decks-v1188.mjs';
import {canonicalCard,cardLabel,ownedOptions} from './trading-table-v1176.mjs';
import {verifiedIdentity,deploymentObservation} from './card-inspector-v1167.mjs';
const cards=Object.entries(ALIEN_COLLECTIBLE_RANKS).flatMap(([f,ranks])=>ranks.map((rank,i)=>({faction:f,edition:1,serial:9,card_position:i+1,card_count:13,owner_user_id:'noah',foil_positions:[],card_id:f.replaceAll(' ','').toUpperCase()+'-01-00009-'+String(i+1).padStart(2,'0')})));
test('the two alien factions have 26 real distinct identities, not catalogue previews',async()=>{
 const collection=createDiamondCollection({collectibleCards:async()=>({uid:'noah',cards})});await collection.load('noah');
 assert.equal(collection.decks.length,26);
 const rows=collectionRows(collection.decks),owned=rows.filter(r=>r.kind==='owned');
 assert.equal(owned.length,26);assert.equal(new Set(owned.map(r=>r.id)).size,26);
 assert.equal(filterCollectionRows(rows,{faction:'Alien Collective',rank:'unit:106'}).length,7);
 assert.equal(filterCollectionRows(rows,{faction:'Crystalline',rank:'crystal:7'}).length,6);
 for(const r of owned){assert.ok(collectionCardMarkup(r).includes('data-collector-id="'+r.id+'"'));assert.equal(verifiedIdentity({faction:r.faction,rank:r.rank,collectorId:r.id},collection.decks).cardId,r.id);assert.ok(canonicalCard(r.card));}
 assert.equal(ownedOptions(cards).length,26);
 assert.notEqual(cardLabel(cards[0]),cardLabel(cards[1]));
});
test('position, not a repeated value or crystal evolution, determines identity',()=>{
 const first=cards.find(c=>c.faction==='Crystalline');
 const rank=rankForCard(first);
 assert.equal(collectibleIdentity(rank,first).cardId,collectibleIdentity(rank+3,first).cardId);
 assert.equal(collectibleIdentity(rank,{...first,card_position:null}),null);
 assert.equal(resolveCardSelection(cards,'Crystalline',rank,{}),null);
 assert.equal(resolveCardSelection(cards,'Crystalline',rank,{},2).card_position,2);
 assert.equal(canonicalCard({...first,card_id:'CRYSTALLINE-01-00009-02'}),null);
 assert.equal(deploymentObservation({faction:first.faction,rank,collectorId:first.card_id},first,{record:true,mode:'career',matchId:'fixture',round:1}),null);
});
test('Josh’s transferred Ace keeps original serial 1, regardless of current owner 9',()=>{
 const ace={faction:'Afton Down',edition:1,serial:1,card_count:13,card_position:1,owner_user_id:'noah',card_id:'AFTON-01-00001-01',foil_positions:[]};
 assert.equal(canonicalCard(ace).card_id,ace.card_id);
 const rows=collectionRows([ace]);assert.equal(rows.find(r=>r.kind==='owned').id,ace.card_id);
 assert.match(collectionCardMarkup(rows.find(r=>r.kind==='owned')),/AFTON-01-00001-01/);
});
