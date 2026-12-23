import test from 'node:test';
import assert from 'node:assert/strict';
import {start,standardRules,buy,warpBotCard,botCard,breakdown} from './suits-core.mjs';
import {startOnline,onlineView} from './pvp-core-adapter-v1115.mjs';
import {duelAbilityStatuses,visibleCp} from './cp-status-model-v1207.mjs';
import {startTableMatch,applyTableAction,tableMatchView} from './supabase/functions/suits-pvp/tables-engine.mjs';
import {mimicOverlay,mimicCardEffect} from './mimic-feedback-v1124.mjs';
import {createActionQueue} from './combat-action-feed-v1205.mjs';
import {commandAssessment} from './stratos-command-v1204.mjs';
const rng=()=>.42;
test('Warp World minimizes actual Afton Down points rather than selecting the low straight',()=>{
 const s=start(['Diamonds','Afton Down'],{...standardRules(),aftonStraight:true,universal:true},rng);
 Object.assign(s.players[0],{played:[10,11,13],ability:'warp-world'});
 const p=s.players[1];Object.assign(p,{played:[2,3],hand:[4,5,6]});
 assert.equal(warpBotCard(s,1),5);assert.equal(botCard(s,1),5);
 assert.equal(breakdown({...p,played:[2,3,5]},s.players[0],s.cfg).total,10);
 s.players[0].hand=[2,3,4,5,6];s.players[0].deck.reverse();s.players[0].pending='elite';
 assert.equal(botCard(s,1),5);
});
test('Warp World chooses descending Verd / ascending Boffin to suppress avoidable synergy',()=>{
 for(const [f,expected] of [['Verd',2],['Boffin',4]]){
  const s=start(['Afton Down',f],{...standardRules(),universal:true},rng);
  Object.assign(s.players[0],{ability:'warp-world',played:[9,10]});
  const p=s.players[1];Object.assign(p,{played:[3],hand:[2,4,9]});
  // Minimize total across remaining legal permutations; first rank is deterministic.
  const r=warpBotCard(s,1);assert.ok([2,4].includes(r));
  const candidates=[[3,2,4],[3,4,2]].map(played=>breakdown({...p,played},s.players[0],s.cfg).total);
  assert.equal(candidates[r===2?0:1],Math.min(...candidates));
 }
});
test('Warfare command costs stay private until actual Boomerang activation',()=>{
 const s=startOnline(['Diamonds','Boffin'],{universal:true},rng,1000);
 s.phase='shop';s.round=3;s.players[1].cp=9;
 assert.ok(buy(s,1,'boomerang'));assert.equal(s.players[1].cp,6);
 assert.equal(onlineView(s,0).players[1].cp,9);assert.equal(onlineView(s,1).players[1].cp,6);
 s.phase='play';s.players[1].ability='boomerang';s.players[1].pending=null;
 assert.equal(onlineView(s,0).players[1].cp,9);
 s.universalEvents=[{kind:'boomerang',side:1,target:0,rank:14,slot:0}];
 assert.equal(onlineView(s,0).players[1].cp,6);
});
test('shared Warp World banner publishes only the activated spend',()=>{
 const s=start(['Diamonds','Verd'],{...standardRules(),universal:true},rng);
 s.phase='play';s.round=3;const p=s.players[1];Object.assign(p,{cp:4,ability:'warp-world',concealedCommand:{id:'warp-world',round:3,cost:6}});
 assert.equal(visibleCp(s,p,1,0,duelAbilityStatuses(s,0)),4);
});
test('Tables command spend is private on the server, own CP remains exact',()=>{
 let s=startTableMatch([{id:'p0',faction:'Diamonds'},{id:'p1',faction:'Boffin'}],{now:1000,rng,arsenal:true,careerFlow:true,specialized:true,universal:true});
 s.players[1].cp=10;s.round=2;s.phase="command";s.commands={};s.active=["p0","p1"];s.targets={};
 const option=tableMatchView(s,'p1').ownAbilities.find(a=>a.id==='boomerang'&&a.available);
 assert.ok(option);
 s=applyTableAction(s,'p1',{type:'command',ability:option.id,version:s.version},1001);
 assert.equal(tableMatchView(s,'p0').players[1].cp,10);
 assert.equal(tableMatchView(s,'p1').players[1].cp,10-option.cost);
});
test('altered Ace and halved Ace show independent effective badge, unchanged normal card',()=>{
 const s={phase:'play',players:[{played:[14,14,9],fieldValues:[2,11,9],universalHalf:[1]}]};
 assert.equal(mimicCardEffect(s,0,0).value,2);assert.equal(mimicCardEffect(s,0,1).value,5);
 const original='<button class="card art"><span>A</span></button>';
 assert.match(mimicOverlay(original,s,0,0),/Effective combat value 2/);
 assert.match(mimicOverlay(original,s,0,0),/<span>A<\/span>/);
 assert.equal(mimicOverlay(original,s,0,2),original);
});
test('queued return prompts never replay after settling the engagement',()=>{
 let cb;const mounted=[];
 const q=createActionQueue({schedule:f=>(cb=f,1),unschedule:()=>{},mount:x=>{mounted.push(x.kind);return ()=>{}}});
 q.enqueue('m:2',[{kind:'boomerang',returnSlot:0},{kind:'ghost'}]);q.phase('m:2','resolve');cb();assert.deepEqual(mounted,['ghost']);q.clear();
});
