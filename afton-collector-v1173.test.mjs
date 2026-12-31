import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {DIAMOND_RANKS,collectibleIdentity,humanCard,createDiamondCollection,collectibleFinish} from './diamonds-collector-v1165.mjs';
import {verifiedIdentity,deploymentObservation} from './card-inspector-v1167.mjs';
import {accounts} from './accounts-v070.mjs';
const own='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const deck=(serial=20,uid=own)=>({faction:'Afton Down',edition:1,serial,owner_user_id:uid,card_count:13,foil_positions:[]});
test('all 13 Afton cards have unique permanent faction-specific IDs and approved assets',()=>{
 const ids=new Set();
 for(let sn=1;sn<=20;sn++)for(const rank of DIAMOND_RANKS){
  const id=collectibleIdentity(rank,deck(sn));ids.add(id.cardId);
  assert.equal(id.serial,String(sn).padStart(5,'0'));
  assert.ok(existsSync(new URL('./assets/afton-collector-v1173/'+rank+'.webp',import.meta.url)));
  const h=humanCard(rank,'Afton Down','play:'+rank,'mark',deck(sn));
  assert.ok(h.includes('class="card collector-afton red mark"'));
  assert.ok(h.includes('data-collector-id="'+id.cardId+'"'));
  assert.ok(h.includes('Nº '+id.serial));
  assert.ok(h.includes('data-action="play:'+rank+'"'));
  assert.ok(!h.includes('collector-foil'));
 }
 assert.equal(ids.size,260);
 assert.equal(collectibleIdentity(14,deck()).cardId,'AFTON-01-00020-01');
 assert.equal(collectibleIdentity(13,deck()).cardId,'AFTON-01-00020-13');
 assert.notEqual(collectibleIdentity(14,{...deck(),faction:'Diamonds'}).cardId,collectibleIdentity(14,deck()).cardId);
});
test('opponent or unauthenticated artwork has no forged account serial',()=>{
 for(const d of [null,{...deck(),owner_user_id:null},{...deck(),faction:'Diamonds'},deck(0)]){
  const h=humanCard(14,'Afton Down','','',d);
  assert.ok(h.includes('afton-collector-v1173/14.webp'));
  assert.doesNotMatch(h,/data-collector-id|Nº/);
 }
 assert.equal(collectibleFinish(14,{...deck(),foil_positions:[1]}),'standard');
});
test('account loader filters ownership and preserves existing Diamond and Verd decks',async()=>{
 const diamond={...deck(),faction:'Diamonds'},verd={...deck(1),faction:'Verd'};
 const c=createDiamondCollection({collectibleDecks:async()=>({uid:own,decks:[deck(7,other),diamond,verd,deck()]})});
 await c.load(own);assert.equal(c.decks.length,3);assert.equal(c.forOwner(own,'Afton Down').serial,20);
 assert.equal(c.forOwner(other,'Afton Down'),null);assert.equal(c.deck.faction,'Diamonds');
 const cardId=collectibleIdentity(13,deck()).cardId,row={rank:13,faction:'Afton Down',collectorId:cardId};
 assert.ok(verifiedIdentity(row,c.decks));assert.equal(verifiedIdentity(row,deck(7,other)),null);
 const observation=deploymentObservation(row,c.decks,{record:true,mode:'tables',matchId:'t',round:1});
 assert.equal(observation.faction,'Afton Down');assert.equal(observation.serial,20);assert.equal(observation.card_position,13);
 c.reset();assert.equal(c.forFaction('Afton Down'),null);
});
test('API retrieves Afton ownership and owner-scoped history, without client issuance',async()=>{
 const map=new Map([['suits.cloud.session.v1',JSON.stringify({user:{id:own},access_token:'mock',expires_at:Date.now()/1000+3600})]]);
 const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const requests=[];const api=accounts(storage,()=>{},async(url,opt)=>{requests.push([url,opt]);return {ok:true,json:async()=>[deck()]}});
 await api.collectibleDecks();await api.collectibleCardHistory(deck(),13);
 assert.match(requests[0][0],/faction=in\.\(Diamonds,Verd,Afton%20Down,Boffin\)/);
 assert.match(requests[1][0],/faction=eq\.Afton%20Down/);
 assert.ok(requests.every(([u,o])=>u.includes(own)&&o.method==='GET'&&o.headers.Authorization==='Bearer mock'));
 await assert.rejects(api.collectibleCardHistory(deck(9,other),13));assert.equal(requests.length,2);
});
test('all live modes load the updated renderer and do not display duplicate generic glyphs',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 const routes=['accounts-v070.html','multiplayer-v100.html','tables-lab.html','collection-v1165.html','trading-table-v1176.html'];
 const version=(f,ext)=>read(f).match(new RegExp('diamonds-collector-v1165\\.'+ext+'\\?v=(\\d+)'))?.[1];
 const current=version(routes[0],'mjs');assert.ok(current&&Number(current)>=1175);
 for(const f of routes){assert.equal(version(f,'css'),current,f);if(f!=='trading-table-v1176.html')assert.equal(version(f,'mjs'),current,f)}
 for(const f of ['card-inspector-v1167.mjs','deck-inspection-v1171.mjs','deck-loadout-ui-v1156.mjs','tables-battlefield.mjs','trading-table-v1176.mjs'])assert.equal(version(f,'mjs'),current,f);
 assert.equal(read('trading-table-ui-v1176.mjs').match(/collection-base-decks-v1188\.mjs\?v=(\d+)/)?.[1],current);
 assert.ok(read('diamonds-collector-v1165.css').includes('.card.collector-afton > .corner,.card.collector-afton > .pip{visibility:hidden!important}'));
 assert.ok(read('collection-v1165.html').includes('collectionViewRows(collection.decks,view)'));
});
