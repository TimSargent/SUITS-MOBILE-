import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {DIAMOND_RANKS,collectibleIdentity,collectibleFinish,humanCard,createDiamondCollection,equipmentForLoadout} from './diamonds-collector-v1165.mjs';
import {collectionRows,collectionCardMarkup,filterCollectionRows} from './collection-base-decks-v1188.mjs';
import {validateDeck} from './deck-loadouts-v1156.mjs';
import {validateDeck as serverValidate} from './supabase/functions/suits-pvp/deck-loadouts-v1156.mjs';
import {canonicalCard} from './trading-table-v1176.mjs';
import {verifiedIdentity,deploymentObservation} from './card-inspector-v1167.mjs';
const owner='11111111-1111-4111-8111-111111111111';
const card=(rank,serial=42,foil=false)=>({faction:'Boffin',edition:1,serial,owner_user_id:owner,card_count:13,card_position:rank===14?1:rank,foil_positions:foil?[rank===14?1:rank]:[]});
test('Boffin has thirteen original standard faces, four foil finishes, no baked or guest serial',()=>{
 const ids=new Set();
 for(const rank of DIAMOND_RANKS){
  const row=card(rank),id=collectibleIdentity(rank,row);
  assert.equal(id.cardId,'BOFFIN-01-00042-'+String(row.card_position).padStart(2,'0'));
  ids.add(id.cardId);
  for(const d of [null,{...row,owner_user_id:null},{...row,faction:'Verd'}]){
   const html=humanCard(rank,'Boffin','play:'+rank,'',d);
   assert.match(html,new RegExp('boffin-collector-v1190/'+rank+'\\.webp'));
   assert.doesNotMatch(html,/data-collector-id|Nº /);
  }
  const html=humanCard(rank,'Boffin','play:'+rank,'',row);
  assert.match(html,new RegExp(id.cardId));assert.match(html,/Nº 00042/);assert.doesNotMatch(html,/collector-foil/);
  assert.ok(existsSync('assets/boffin-collector-v1190/'+rank+'.webp'));
  const foil=humanCard(rank,'Boffin','','',card(rank,42,true));
  assert.equal(collectibleFinish(rank,card(rank,42,true)),[11,12,13,14].includes(rank)?'foil':'standard');
  if([11,12,13,14].includes(rank)){
   assert.match(foil,new RegExp(rank+'-foil\\.webp'));
   const bytes=readFileSync('assets/boffin-collector-v1190/'+rank+'-animated.webp');
   assert.ok(bytes.includes(Buffer.from('ANIM'))&&bytes.includes(Buffer.from('ANMF')));
  }
 }
 assert.equal(ids.size,13);
});
test('Boffin ownership supersedes catalogue previews and can be equipped, inspected and traded',async()=>{
 const cards=DIAMOND_RANKS.map(rank=>card(rank));
 const collection=createDiamondCollection({collectibleCards:async()=>({uid:owner,cards:[...cards,{...card(14,43),owner_user_id:'other'}]})});
 await collection.load(owner);
 assert.equal(collection.decks.length,13);
 const rows=filterCollectionRows(collectionRows(collection.decks),{faction:'Boffin'});
 assert.equal(rows.length,13);assert.ok(rows.every(r=>r.kind==='owned'&&r.id));
 const loadout={id:'b',name:'Boffin',faction:'Boffin',abilities:[],cardSelections:{1:'BOFFIN-01-00042-01'}};
 for(const validate of [validateDeck,serverValidate]){
  assert.deepEqual(validate(loadout),loadout);assert.equal(validate({...loadout,cardSelections:{1:'DIA-01-00042-01'}}),null);
 }
 assert.equal(equipmentForLoadout(cards,loadout).length,13);
 const ace=rows[0];assert.match(collectionCardMarkup(ace),/BOFFIN-01-00042-01/);
 const record={rank:14,faction:'Boffin',collectorId:ace.id};
 assert.ok(verifiedIdentity(record,cards));
 assert.equal(deploymentObservation(record,cards,{record:true,mode:'tables',matchId:'fixture',round:1}).serial,42);
 assert.ok(canonicalCard({...card(14),card_id:ace.id}));
});
test('migration extends issuance, owned card events, snapshot and legacy without granting or duplicating foils',()=>{
 const sql=readFileSync('supabase/migrations/20261219203500_boffin_first_edition.sql','utf8');
 assert.match(sql,/select 'Boffin',1,d.serial,d.owner_user_id/);
 assert.match(sql,/u.email_confirmed_at is not null and u.is_anonymous is not true/);
 assert.match(sql,/after insert on public.suits_collectible_decks/);
 assert.equal((sql.match(/on conflict \(owner_user_id,faction,edition\) do nothing/g)||[]).length,2);
 for(const f of ['snapshot_cards','capture_duel','capture_tables'])assert.match(sql,new RegExp('create or replace function suits_collectibles_private\\.'+f+'\\('));
 assert.doesNotMatch(sql,/update public\.suits_collectible_(cards|decks)/i);
});
