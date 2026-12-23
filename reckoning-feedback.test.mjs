import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RECKONING} from './engine-v1109.mjs';
const html=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8');
test('browser loads matched core and engine revisions before module entry',()=>{
 for(const file of ['accounts-v070.html','multiplayer-v100.html']){
  const page=readFileSync(new URL(file,import.meta.url),'utf8');
  const m=page.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  assert.ok(m);assert.ok(m.index<page.indexOf('<script type="module">'));
  const imports=JSON.parse(m[1]).imports;
  const revision=imports['./suits-core.mjs']?.match(/^\.\/suits-core\.mjs\?v=(\d+)$/)?.[1];
  assert.ok(revision&&Number(revision)>=1172);
  assert.equal(imports['./engine-v1109.mjs'],'./engine-v1109.mjs?v='+revision);
 }
 assert.equal(RECKONING.resolution,'defender-sacrifice');
 assert.match(html,/Could not confirm /);
});
test('Reckoning outcome is routed through the shared nonblocking feed',async()=>{
 const {createActionFeed}=await import('./combat-action-feed-v1205.mjs');
 const feed=createActionFeed();
 const s={phase:'prepare',round:1,cfg:{},players:[{faction:'Afton Down',played:[]},{faction:'Diamonds',played:[]}],aftonEvents:[{type:'reckoning',side:0,hit:true,rank:4,damage:4}]};
 assert.match(feed(s)[0].result,/−4 HP/);
 assert.deepEqual(feed(s),[]);
 s.aftonEvents.push({type:'reckoning',side:1,hit:false,damage:0});
 assert.match(feed(s)[0].result,/No damage dealt/);
 assert.doesNotMatch(html,/function reckoningFeedback/);
});
