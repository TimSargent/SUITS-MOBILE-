import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const token='1215';
test('every active game entrypoint resolves the new CP-status export to the same immutable cache key',()=>{
 for(const name of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html','academy-v080.html']){
  const html=read(name),map=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  for(const module of ['cp-status-model-v1207.mjs','engine-v1109.mjs','suits-core.mjs','combat-action-feed-v1205.mjs','combat-status-v1206.mjs','deck-loadouts-v1156.mjs','universal-abilities-v1155.mjs']){
   assert.equal(map['./'+module],'./'+module+'?v='+(module==='deck-loadouts-v1156.mjs'?'1221':['suits-core.mjs','engine-v1109.mjs'].includes(module)?'1227':token),name+' '+module);
  }
  assert.equal(map['./suits-core.mjs?v=1215'],'./suits-core.mjs?v=1227');
  assert.equal(map['./engine-v1109.mjs?v=1215'],'./engine-v1109.mjs?v=1227');
  assert.equal(map['./universal-abilities-v1155.mjs?v=1156'],'./universal-abilities-v1155.mjs?v='+token);
  assert.equal(map['./deck-loadouts-v1156.mjs?v=1202'],'./deck-loadouts-v1156.mjs?v=1221');
  assert.equal(map['./combat-status-v1206.mjs?v=12131'],'./combat-status-v1206.mjs?v='+token);
  assert.equal(map['./cp-status-model-v1207.mjs?v=1208'],'./cp-status-model-v1207.mjs?v='+token);
 }
 assert.match(read('cp-status-model-v1207.mjs'),/export function visibleCp/);
 for(const name of ['combat-status-v1206.mjs','combat-action-feed-v1205.mjs']) assert.ok(read(name).includes('cp-status-model-v1207.mjs?v='+token),name);
 assert.ok(read('index.html').includes("set('v','1227')"));
});
