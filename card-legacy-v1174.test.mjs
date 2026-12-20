import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {legacySummary,normalizeSoloLegacyReceipt,abilityName} from './card-legacy-v1174.mjs';
import {accounts} from './accounts-v070.mjs';
test('Signature ability follows individually recorded use counts and ties deterministically',()=>{
 const a=legacySummary({wins:3,losses:1,draws:1,matches:5,abilities:[{ability:'zombify',uses:3},{ability:'infiltration',uses:5},{ability:'mutation',uses:0}]});
 assert.equal(a.winRate,60);assert.equal(a.signature.ability,'infiltration');assert.equal(a.abilities.length,2);assert.equal(legacySummary({}).winRate,null);assert.equal(abilityName('illegal-upgrade'),'Illegal Upgrade');
});
test('Solo replay normalization retains the printed rank of a tagged own card only',()=>{
 const r={factions:['Afton Down','Diamonds'],events:[{kind:'deploy',side:0,rank:-1000074},{kind:'deploy',side:1,rank:-1000074},{kind:'deploy',side:0,rank:7}]};
 const v=normalizeSoloLegacyReceipt(r);assert.equal(v.events[0].rank,2);assert.equal(v.events[0].ability,'zombify');assert.equal(v.events[1].rank,-1000074);assert.equal(v.events[2].rank,7);assert.equal(r.events[0].rank,-1000074);
});
test('Card Legacy RPC reads only the current authenticated collector ID',async()=>{
 const uid='00000000-0000-4000-8000-000000000002',session={user:{id:uid},access_token:'test-token',expires_at:Date.now()/1000+3600};
 const map=new Map([['suits.cloud.session.v1',JSON.stringify(session)]]),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},requests=[];
 const api=accounts(storage,()=>{},async(url,options)=>{requests.push({url,options});return {ok:true,json:async()=>({stats:{pvp:{},solo:{}}})}});
 const deck={owner_user_id:uid,faction:'Afton Down',edition:1,serial:2};
 await api.collectibleCardLegacy(deck,2);assert.ok(requests[0].url.endsWith('/rpc/suits_card_legacy'));assert.deepEqual(JSON.parse(requests[0].options.body),{p_faction:'Afton Down',p_edition:1,p_serial:2,p_position:2});
 assert.equal(requests[0].options.headers.Authorization,'Bearer test-token');await assert.rejects(api.collectibleCardLegacy({...deck,owner_user_id:'another'},2));await assert.rejects(api.collectibleCardLegacy(deck,14));assert.equal(requests.length,1);
});
test('All inspector routes share the new card back and current cache version',()=>{
 for(const file of ['accounts-v070.html','multiplayer-v100.html','tables-battlefield.mjs','collection-v1165.html','deck-inspection-v1171.mjs'])assert.match(readFileSync(new URL(file,import.meta.url),'utf8'),/card-inspector-v1167\.mjs\?v=(1193|1197)/);
 assert.match(readFileSync(new URL('card-inspector-v1167.mjs',import.meta.url),'utf8'),/collectibleCardLegacy\(view.deck,Number\(view.id.position\)\)/);
});
