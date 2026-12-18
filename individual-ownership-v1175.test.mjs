import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectibleIdentity,collectibleFinish,resolveCardSelection,createDiamondCollection,equipmentForLoadout,humanCard} from './diamonds-collector-v1165.mjs';
import {validateDeck,normalizeDecks,selectedDeck} from './deck-loadouts-v1156.mjs';
import {verifiedIdentity} from './card-inspector-v1167.mjs';
const c=(serial,pos,owner='me',foil=false)=>({faction:'Diamonds',edition:1,serial,card_position:pos,card_count:13,owner_user_id:owner,foil_positions:foil?[pos]:[]});
const a=c(2,13,'me',true),b=c(7,13),ace=c(2,1),other=c(1,13,'other');
test('Distinct owned copies of a rank survive collection loading; reject foreign cards',async()=>{
 const coll=createDiamondCollection({collectibleCards:async()=>({uid:'me',cards:[ace,a,b,other]})});await coll.load('me');
 assert.equal(coll.decks.length,3);assert.equal(coll.forFaction('Diamonds',13,'DIA-01-00007-13'),coll.decks[2]);
 assert.equal(coll.forOwner('other','Diamonds',13),null);
});
test('Saved exact-rank slot selects one ID; fallback is generic, never another serial',()=>{
 const deck={id:'test',name:'My deck',faction:'Diamonds',abilities:[],cardSelections:{1:null,13:'DIA-01-00007-13'}};
 const saved=normalizeDecks({active:'test',decks:[deck]});assert.deepEqual(selectedDeck(saved,null,null,{}).cardSelections,deck.cardSelections);
 assert.equal(resolveCardSelection([ace,a,b],'Diamonds',13,deck),b);
 assert.equal(resolveCardSelection([ace,a,b],'Diamonds',14,deck),null);
 assert.equal(resolveCardSelection([ace,a],'Diamonds',13,deck),null);
 assert.deepEqual(equipmentForLoadout([ace,a,b],deck),[b]);
 assert.equal(validateDeck({...deck,cardSelections:{1:'DIA-01-00007-13'}}),null);
 assert.equal(validateDeck({...deck,cardSelections:{13:'AFTON-01-00007-13'}}),null);
});
test('Foil and inspector identify only the selected rank and permanent ID',()=>{
 assert.equal(collectibleIdentity(14,a),null);assert.equal(collectibleFinish(13,a),'foil');
 assert.equal(collectibleFinish(13,b),'standard');assert.match(humanCard(13,'Diamonds','','',b),/DIA-01-00007-13/);
 assert.equal(verifiedIdentity({rank:13,faction:'Diamonds',collectorId:'DIA-01-00007-13'},[a,b]).cardId,'DIA-01-00007-13');
 assert.equal(verifiedIdentity({rank:13,faction:'Diamonds',collectorId:'DIA-01-00001-13'},[a,b]),null);
});
