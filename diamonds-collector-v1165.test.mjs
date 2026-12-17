import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {DIAMOND_RANKS,diamondIdentity,humanCard,createDiamondCollection,fieldCardOwner} from './diamonds-collector-v1165.mjs';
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
 assert.equal(humanCard(13,'Verd','play:13','mark',deck()),original(13,'Verd','play:13','mark'));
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
 assert.match(read('./accounts-v070.html'),/href="\.\/collection-v1165\.html"/);
 assert.match(read('./collection-v1165.html'),/createDiamondCollection\(api\)/);
 assert.match(read('./tables-lab.html'),/TABLES_UI_BUILD!=='1\.1\.67'/);
});

test('collector separator is plain text and is unaffected by the legacy .card span font rule',()=>{
 const markup=humanCard(13,'Diamonds','play:13','',deck());
 assert.match(markup,/<span class="collector-serial"><b>01<\/b> \/ Nº 00002<\/span>/);
 assert.doesNotMatch(markup,/<span> \/ <\/span>/);
 const css=readFileSync(new URL('./diamonds-collector-v1165.css',import.meta.url),'utf8');
 assert.match(css,/\.collector-serial\{[^}]+font:700 4\.1cqw\/1 Arial,sans-serif!important/);
 assert.match(css,/\.collector-serial b\{[^}]+font:inherit!important/);
});
