import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {DIAMOND_RANKS,collectibleIdentity,collectibleFinish,humanCard,createDiamondCollection,equipmentForLoadout} from './diamonds-collector-v1165.mjs';
import {collectionRows,collectionCardMarkup,filterCollectionRows} from './collection-base-decks-v1188.mjs';
import {validateDeck} from './deck-loadouts-v1156.mjs';
import {validateDeck as serverValidate} from './supabase/functions/suits-pvp/deck-loadouts-v1156.mjs';
import {canonicalCard} from './trading-table-v1176.mjs';
import {inspectionIdentity,verifiedIdentity,deploymentObservation} from './card-inspector-v1167.mjs';
import {careerHeroArt} from './suits-live-v1180.mjs';
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const card=(rank,serial=42,foil=false,extra={})=>({faction:'Verd',edition:1,serial,owner_user_id:owner,card_count:13,card_position:rank===14?1:rank,art_variant:'standard',foil_positions:foil?[rank===14?1:rank]:[],...extra});
const court=r=>[11,12,13,14].includes(r);
test('all 13 Verd standard faces retain the actual assigned serial and card action; guests have no ID',()=>{
 const ids=new Set();
 for(const rank of DIAMOND_RANKS){
  const row=card(rank),id=collectibleIdentity(rank,row);ids.add(id.cardId);
  assert.equal(id.cardId,'VERD-01-00042-'+String(row.card_position).padStart(2,'0'));
  const src='verd-collector-v1191/'+rank+'.webp';
  assert.ok(existsSync('assets/'+src));
  for(const d of [null,{...row,owner_user_id:null},{...row,faction:'Boffin'},{...row,card_position:99}]){
   const html=humanCard(rank,'Verd','play:'+rank,'',d);
   assert.ok(html.includes(src));assert.match(html,/data-action="play:/);assert.doesNotMatch(html,/data-collector-id|Nº |collector-foil|00001/);
  }
  const html=humanCard(rank,'Verd','play:'+rank,'',row);
  assert.ok(html.includes(src)&&html.includes(id.cardId));assert.match(html,/Nº 00042/);assert.doesNotMatch(html,/collector-foil|verd-shofar/);
 }
 assert.equal(ids.size,13);
});
test('only entitled Verd court cards use the surface-reflective foil and animated files',()=>{
 for(const rank of DIAMOND_RANKS){
  const row=card(rank,42,true),html=humanCard(rank,'Verd','','',row);
  assert.equal(collectibleFinish(rank,row),court(rank)?'foil':'standard');
  if(court(rank)){
   assert.match(html,new RegExp('verd-collector-v1191/'+rank+'-foil\\.webp'));
   assert.match(html,/collector-verd-genesis-foil-/);
   const bytes=readFileSync('assets/verd-collector-v1191/'+rank+'-animated.webp');
   assert.ok(bytes.includes(Buffer.from('ANIM'))&&bytes.includes(Buffer.from('ANMF')));
  }else assert.doesNotMatch(html,/collector-foil/);
 }
 assert.doesNotMatch(humanCard(14,'Verd','','',card(14,42,true,{owner_user_id:null})),/collector-foil/);
});
test('Joshua relic identity, its original art, numbered shofar and finishes are preserved even on transfer',()=>{
 for(const rank of DIAMOND_RANKS){
  for(const uid of [owner,other]){
   const row=card(rank,1,true,{art_variant:'joshua-relic',owner_user_id:uid});
   const html=humanCard(rank,'Verd','','',row);
   assert.doesNotMatch(html,/verd-collector-v1191/);
   assert.ok(html.includes(collectibleIdentity(rank,row).cardId));
   if(court(rank)){assert.match(html,/verd-collector-v1170\//);assert.match(html,/collector-verd-foil-/)}
   else {assert.match(html,/verd-shofar/);assert.doesNotMatch(html,/collector-foil/)}
  }
 }
 for(const row of [card(13,1,true),card(13,2,true,{art_variant:'joshua-relic'}),card(13,1,true,{art_variant:'joshua-relic',owner_user_id:null})]){
  assert.match(humanCard(13,'Verd','','',row),/verd-collector-v1191/);
  assert.doesNotMatch(humanCard(13,'Verd','','',row),/13-relic|verd-shofar/);
 }
});
test('standard Verd inventory, loadout, public inspection and trade use the unchanged canonical identity',async()=>{
 const cards=DIAMOND_RANKS.map(rank=>card(rank,42,rank===14));
 const snapshot=structuredClone(cards);
 const inventory=createDiamondCollection({collectibleCards:async()=>({uid:owner,cards:[...cards,card(14,43,true,{owner_user_id:other})]})});
 await inventory.load(owner);
 const rows=filterCollectionRows(collectionRows(inventory.decks),{faction:'Verd'});
 assert.equal(rows.length,13);assert.equal(rows.filter(r=>r.finish==='foil').length,1);
 const ace=rows[0],id='VERD-01-00042-01';
 assert.equal(ace.id,id);assert.match(collectionCardMarkup(ace),/14-foil\.webp/);
 const loadout={id:'verd',name:'Verd',faction:'Verd',abilities:[],cardSelections:{1:id}};
 for(const validate of [validateDeck,serverValidate])assert.deepEqual(validate(loadout),loadout);
 assert.equal(equipmentForLoadout(cards,loadout).length,13);
 const appearance={...cards[0],card_id:id};
 const observed={rank:14,faction:'Verd',collectorId:id,publicAppearance:appearance};
 assert.equal(inspectionIdentity(observed,[]).publicOnly,true);
 assert.equal(deploymentObservation(observed,[],{record:true,mode:'tables',matchId:'fixture',round:1}),null);
 assert.ok(verifiedIdentity(observed,cards));
 assert.equal(deploymentObservation(observed,cards,{record:true,mode:'tables',matchId:'fixture',round:1}).serial,42);
 assert.ok(canonicalCard(appearance));
 assert.deepEqual(cards,snapshot);
});
test('standard Verd hero art cannot leak Joshua art from a foreign or wrong-serial card',()=>{
 const standard=['./assets/verd-collector-v1191/13.webp','./assets/verd-collector-v1191/12.webp'];
 const relic=[13,12].map(rank=>card(rank,1,true,{art_variant:'joshua-relic'}));
 assert.deepEqual(careerHeroArt({faction:'Verd'},relic,other),standard);
 assert.deepEqual(careerHeroArt({faction:'Verd'},relic.map(c=>({...c,serial:2})),owner),standard);
 assert.deepEqual(careerHeroArt({faction:'Verd'},relic,owner),['./assets/verd-collector-v1170/13-relic.webp','./assets/verd-collector-v1170/12.webp']);
});
