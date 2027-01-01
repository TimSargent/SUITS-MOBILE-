import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const token='1215';
test('every active game entrypoint resolves the new CP-status export to the same immutable cache key',()=>{
 for(const name of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html','academy-v080.html']){
  const html=read(name),map=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  for(const module of ['cp-status-model-v1207.mjs','engine-v1109.mjs','suits-core.mjs','combat-action-feed-v1205.mjs','combat-status-v1206.mjs','deck-loadouts-v1156.mjs','universal-abilities-v1155.mjs']){
   assert.equal(map['./'+module],'./'+module+'?v='+(module==='combat-action-feed-v1205.mjs'?'1234-polish':module==='deck-loadouts-v1156.mjs'?'1221':['suits-core.mjs','engine-v1109.mjs','universal-abilities-v1155.mjs'].includes(module)?'1238':token),name+' '+module);
  }
  assert.equal(map['./suits-core.mjs?v=1215'],'./suits-core.mjs?v=1238');
  assert.equal(map['./engine-v1109.mjs?v=1215'],'./engine-v1109.mjs?v=1238');
  assert.equal(map['./engine-v1109.mjs?v=1227'],'./engine-v1109.mjs?v=1238');
  assert.equal(map['./suits-core.mjs?v=1227'],'./suits-core.mjs?v=1238');
  assert.equal(map['./universal-abilities-v1155.mjs?v=1156'],'./universal-abilities-v1155.mjs?v=1238');
  assert.equal(map['./deck-loadouts-v1156.mjs?v=1202'],'./deck-loadouts-v1156.mjs?v=1221');
  assert.equal(map['./combat-status-v1206.mjs?v=12131'],'./combat-status-v1206.mjs?v='+token);
  assert.equal(map['./cp-status-model-v1207.mjs?v=1208'],'./cp-status-model-v1207.mjs?v='+token);
 }
 assert.match(read('cp-status-model-v1207.mjs'),/export function visibleCp/);
 for(const name of ['combat-status-v1206.mjs','combat-action-feed-v1205.mjs']) assert.ok(read(name).includes('cp-status-model-v1207.mjs?v='+token),name);
 assert.ok(read('index.html').includes("set('v','1247')"));
});

test('release cache keys retain current shell while ordinary recall is removed',()=>{
 for(const name of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html']){
  const html=read(name),map=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  assert.match(html,/responsive-shell-v1227\.css\?v=1231-final/);
  assert.equal(map['./patch-notes-v1115.mjs'],'./patch-notes-v1115.mjs?v=1247-release');
  assert.equal(map['./patch-notes-v1115.mjs?v=1227'],'./patch-notes-v1115.mjs?v=1247-release');
  if(name==='tables-lab.html'){
   assert.equal(map['./tables-battlefield.mjs'],'./tables-battlefield.mjs?v=1247-release');
   assert.equal(map['./tables-battlefield.mjs?v=1227'],'./tables-battlefield.mjs?v=1247-release');
   assert.match(html,/from '\.\/tables-battlefield\.mjs\?v=1247-release'/);
  }
  assert.doesNotMatch(html,/recall-deployment-ui|recall-deploy'|recallDeploymentView|recallHand/);
 }
 assert.doesNotMatch(read('tables-battlefield.mjs'),/recall-deploy|recallDeployment|recallHand/);
 assert.doesNotMatch(read('responsive-shell-v1227.css'),/recall-deployment-card|recall-slot-in/);
 assert.match(read('accounts-v070.html'),/advanceBot\(\)\},400\)/);
 assert.doesNotMatch(read('accounts-v070.html'),/recallDeploymentView\(s,0\)\?1600/);
});

test('v1.2.47 release labels and approved clarity asset versions agree',()=>{
 for(const name of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html']){
  const html=read(name);assert.match(html,/1\.2\.47/);assert.match(html,/combat-clarity-v1234\.css\?v=1241-resolve/);
 }
 for(const name of ['accounts-v070.html','multiplayer-v100.html','tables-battlefield.mjs'])assert.match(read(name),/combat-clarity-v1234\.mjs\?v=1241-resolve/);
 assert.match(read('tables-battlefield.mjs'),/TABLES_UI_BUILD='1\.2\.47'/);
 assert.match(read('patch-notes-v1115.mjs'),/latestPatch=\{"version":"1.2.47"/);
 assert.equal(JSON.parse(read('release-notes-authored.json'))[0].version,'1.2.47');
});
