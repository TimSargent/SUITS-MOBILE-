import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {DIAMOND_RANKS,diamondIdentity,diamondFinish,collectibleIdentity,collectibleFinish,humanCard,createDiamondCollection,fieldCardOwner} from './diamonds-collector-v1165.mjs';
import {humanCard as original} from './battle-ui-v1029.mjs';
import {accounts} from './accounts-v070.mjs';
const uid='00000000-0000-4000-8000-000000000002',other='00000000-0000-4000-8000-000000000001';
const deck=(serial=2,owner_user_id=uid)=>({faction:'Diamonds',edition:1,serial,owner_user_id,card_count:13});
test('20 editions have precisely 260 distinct card IDs, ordered Ace through King',()=>{
 const ids=new Set();for(let serial=1;serial<=20;serial++)for(const r of DIAMOND_RANKS){const id=diamondIdentity(r,deck(serial));assert.ok(id);ids.add(id.cardId)}
 assert.equal(ids.size,260);assert.equal(diamondIdentity(14,deck()).cardId,'DIA-01-00002-01');assert.equal(diamondIdentity(13,deck()).cardId,'DIA-01-00002-13');
});
test('approved assets and account-specific serials preserve the combat button contract',()=>{
 for(const r of DIAMOND_RANKS){const markup=humanCard(r,'Diamonds','play:'+r,'mark',deck());assert.match(markup,/data-action="play:/);assert.match(markup,/class="card collector-diamond red mark"/);assert.match(markup,/Nº 00002/);assert.doesNotMatch(markup,/00007/);assert.ok(existsSync(new URL('./assets/diamonds-collector-v1165/'+r+'.webp',import.meta.url)))}
 assert.doesNotMatch(humanCard(12,'Diamonds','','',null),/data-collector-id|Nº/);assert.match(humanCard(12,'Diamonds','','',null),/12\.webp/);
 const verdPreview=humanCard(13,'Verd','play:13','mark',deck());assert.match(verdPreview,/collector-verd-genesis mark.*data-action="play:13"/);assert.doesNotMatch(verdPreview,/data-collector-id|Nº /);
 assert.equal(diamondIdentity(14,deck(0)),null);assert.equal(diamondIdentity(20,deck()),null);
});
test('swapped cards follow their original side rather than inheriting the current slot owner',()=>{
 const s={infiltrationSwap:{side:1,ownSlot:2,enemySlot:1}};
 assert.equal(fieldCardOwner(s,0,1),1);assert.equal(fieldCardOwner(s,1,2),0);assert.equal(fieldCardOwner(s,0,0),0);
});
test('ownership loader never attaches another user’s serial and rejects stale responses',async()=>{
 const collection=createDiamondCollection({collectibleDecks:async()=>({uid,decks:[deck(1,other),deck()]})});
 await collection.load(uid);assert.equal(collection.forOwner(uid).serial,2);assert.equal(collection.forOwner(other),null);
 await collection.load(other);assert.equal(collection.deck,null);
 let finish;const delayed=createDiamondCollection({collectibleDecks:()=>new Promise(resolve=>finish=resolve)});
 const request=delayed.load(uid);delayed.reset();finish({uid,decks:[deck()]});await request;assert.equal(delayed.deck,null);
 const unavailable=createDiamondCollection({collectibleDecks:async()=>{throw Error('offline')}});
 await unavailable.load(uid);assert.equal(unavailable.state,'error');assert.equal(unavailable.deck,null);
});
test('account read uses signed-in identity and read-only request; no signed-in account returns no deck',async()=>{
 const session={user:{id:uid},access_token:'test-token',expires_at:Date.now()/1000+3600};
 const map=new Map([['suits.cloud.session.v1',JSON.stringify(session)]]),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 let calls=0;const api=accounts(storage,()=>{},async(url,options)=>{calls++;assert.match(url,/suits_collectible_decks\?owner_user_id=eq\./);assert.ok(url.includes(uid));assert.equal(options.method,'GET');assert.equal(options.headers.Authorization,'Bearer test-token');return {ok:true,json:async()=>[deck()]}});
 assert.deepEqual(await api.collectibleDecks(),{uid,decks:[deck()]});map.delete('suits.cloud.session.v1');assert.deepEqual(await api.collectibleDecks(),{uid:null,decks:[]});assert.equal(calls,1);
});
test('all three live screens use the shared renderer and the Collection page is linked',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 for(const p of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html'])assert.match(read('./'+p),/diamonds-collector-v1165/);
 assert.match(read('./tables-battlefield.mjs'),/diamondDeck/);
 assert.match(read('./accounts-v070.html'),/href="\.\/collection-v1165\.html\?v=1247"/);
 assert.match(read('./collection-v1165.html'),/createDiamondCollection\(api\)/);
 const tableBuild=read('./tables-battlefield.mjs').match(/TABLES_UI_BUILD='([^']+)'/)?.[1];assert.ok(tableBuild);assert.ok(read('./tables-lab.html').includes("TABLES_UI_BUILD!=='"+tableBuild+"'"));assert.ok(read('./tables-lab.html').includes('data-version="'+tableBuild+'"'));
});

test('collector separator is plain text and is unaffected by the legacy .card span font rule',()=>{
 const markup=humanCard(13,'Diamonds','play:13','',deck());
 assert.match(markup,/<span class="suits-print-serial collector-serial"><b>01<\/b> \/ Nº 00002<\/span>/);
 assert.doesNotMatch(markup,/<span> \/ <\/span>/);
 const css=readFileSync(new URL('./card-print-standard-v1201.css',import.meta.url),'utf8');
 assert.match(css,/\.suits-print-serial\{[^}]+font:400 3\.5cqw\/1 "Suits Stencil"/);
 assert.match(css,/\.suits-print-serial>b\{[^}]*font:inherit!important/);
});

test('Awarded foil affects only the entitled Ace and court, not other owners or base IDs',()=>{
 const special={...deck(),foil_positions:[1,11,12,13],foil_awarded_at:'2026-12-17T17:10:00Z'};
 for(const rank of DIAMOND_RANKS){
  const isFoil=[14,11,12,13].includes(rank);
  const html=humanCard(rank,'Diamonds','play:'+rank,'mark',special);
  assert.equal(diamondFinish(rank,special),isFoil?'foil':'standard');
  assert.equal(html.includes('collector-foil-'+rank+' '),isFoil);
  assert.ok(html.includes(diamondIdentity(rank,deck()).cardId));
  assert.ok(html.includes('data-action="play:'+rank+'"'));
  assert.equal(diamondFinish(rank,deck(3,other)),'standard');
  assert.equal(diamondFinish(rank,null),'standard');
  assert.ok(!humanCard(rank,'Diamonds','','',null).includes('collector-foil'));
  if(isFoil)for(const mask of ['smoke','shine'])assert.ok(existsSync(new URL('./assets/diamonds-foil-v1169/'+rank+'-'+mask+'.webp',import.meta.url)));
 }
 assert.equal(diamondFinish(2,{...special,foil_positions:[2]}),'standard');
 assert.equal(diamondFinish(11,{...special,owner_user_id:null}),'standard');
 assert.equal(diamondFinish(11,{...special,foil_positions:['11']}),'standard');
 assert.ok(!humanCard(11,'Verd','','',special).includes('collector-foil'));
});
test('The ownership loader retains only the authenticated deck foil entitlements',async()=>{
 const special={...deck(),foil_positions:[1,11,12,13]};
 const collection=createDiamondCollection({collectibleDecks:async()=>({uid,decks:[{...special,owner_user_id:other,serial:1},special]})});
 await collection.load(uid);
 assert.deepEqual(collection.forOwner(uid).foil_positions,[1,11,12,13]);
 assert.equal(collection.forOwner(other),null);assert.ok(Object.isFrozen(collection.deck.foil_positions));
});
test('Foil masks are animated without modifying the underlying card art or serial',()=>{
 const css=readFileSync(new URL('./diamonds-collector-v1165.css',import.meta.url),'utf8');
 assert.ok(css.includes('collector-foil-spectrum 7.2s'));
 assert.ok(css.includes('collector-foil-glint 5.3s'));
 assert.ok(css.includes('mix-blend-mode:color'));
 assert.ok(css.includes('prefers-reduced-motion'));
 assert.ok(css.includes('collector-serial{z-index:3}'));
 const inspector=readFileSync(new URL('./card-inspector-v1167.mjs',import.meta.url),'utf8');
 assert.ok(inspector.includes('Holographic foil awarded'));
 assert.ok(inspector.includes('collectibleFinish(row.rank,ownedDeck)'));
});

test('Verd relic deck uses exclusive art on its entitled Ace and court only',async()=>{
 const verd={...deck(1),faction:'Verd',art_variant:'joshua-relic',foil_positions:[1,11,12,13]};
 const collection=createDiamondCollection({collectibleDecks:async()=>({uid,decks:[deck(),{...verd,owner_user_id:other},verd]})});
 await collection.load(uid);assert.equal(collection.decks.length,2);assert.equal(collection.forOwner(uid,'Verd').serial,1);assert.equal(collection.forOwner(other,'Verd'),null);
 for(const rank of DIAMOND_RANKS){
  const id=collectibleIdentity(rank,verd),html=humanCard(rank,'Verd','play:'+rank,'',verd);
  const foil=[14,11,12,13].includes(rank);
  assert.equal(id.cardId,'VERD-01-00001-'+String(rank===14?1:rank).padStart(2,'0'));
  assert.equal(collectibleFinish(rank,verd),foil?'foil':'standard');
  assert.ok(html.includes(id.cardId));assert.equal(html.includes('collector-verd-foil-'),foil);
  const preview=humanCard(rank,'Verd','play:'+rank,'',null);assert.match(preview,new RegExp('verd-collector-v1191/'+rank+'\\.webp'));assert.doesNotMatch(preview,/data-collector-id|collector-foil|Nº /);
  assert.ok(!humanCard(rank,'Verd','','',{...verd,serial:2}).includes('13-relic'));
  if(foil){const art=rank===13?'13-relic':String(rank);assert.ok(html.includes('/'+art+'.webp'));assert.ok(existsSync(new URL('./assets/verd-collector-v1170/'+art+'-shine.webp',import.meta.url)))}
 }
 assert.ok(existsSync(new URL('./assets/verd-collector-v1170/13-standard.webp',import.meta.url)));
 assert.ok(!humanCard(13,'Verd','','',verd).includes('13-standard.webp'));
});
