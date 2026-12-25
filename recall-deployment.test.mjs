import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as core from './suits-core.mjs';
import * as serverCore from './supabase/functions/suits-pvp/suits-core.mjs';
import {beginTrace} from './match-replay-v1075.mjs';
import * as online from './pvp-core-adapter-v1115.mjs';
import * as serverOnline from './supabase/functions/suits-pvp/pvp-core-adapter-v1115.mjs';
import {startTableMatch,tableMatchView,applyTableAction,rebaseTableAction,advanceTableClock} from './supabase/functions/suits-pvp/tables-engine.mjs';
const rng=()=>.11;
const legacy={index:1,slot:0,rank:13,previousPlayers:[{hand:[13]}],originalDeadline:new Date(61000).toISOString()};
function solo(f=['Diamonds','Verd'],cfg={},engine=core){
 const s=engine.start(f,{...engine.standardRules(),recallDeployment:true,universal:true,...cfg},rng);s.turn=0;return s;
}
test('Career and Competitive: deployments are final for every faction, even with obsolete opt-in',()=>{
 for(const engine of [core,serverCore])for(const faction of ['Diamonds','Verd','Boffin','Afton Down','Alien Collective','Crystalline']){
  const s=solo([faction,'Verd'],{},engine),p=s.players[0],rank=p.hand.find((r,i)=>i>0&&r!==engine.QUEEN&&engine.canDeployRank(p,r));
  assert.ok(rank,faction);const hand=[...p.hand],index=hand.indexOf(rank);hand.splice(index,1);
  s.recallDeployment=structuredClone(legacy);
  assert.ok(engine.play(s,0,rank,rng,rank,index));assert.deepEqual(p.hand,hand);assert.equal(p.played[0],rank);
  assert.equal(s.turn,1);assert.equal(s.recallDeployment,undefined);assert.equal(s.cfg.recallDeployment,undefined);
  const committed=structuredClone(s);assert.equal(engine.recallDeploymentView(s,0),null);assert.equal(engine.recallDeployedCard(s,0),false);assert.deepEqual(s,committed);
 }
});
test('Ordinary three-card engagements still resolve, including trace and score',()=>{
 const s=solo();beginTrace(s,'test');s.players[0].hand=[2,3,4,5,6];s.players[1].hand=[7,8,9,10,11];
 for(let n=0;n<3;n++){
  const r=s.players[0].hand[0];assert.ok(core.play(s,0,r,rng));assert.equal(core.recallDeployedCard(s,0),false);
  assert.ok(core.play(s,1,s.players[1].hand[0],rng));assert.equal(core.recallDeployedCard(s,1),false);
 }
 assert.notEqual(s.phase,'play');assert.ok(s.result);assert.equal(s.trace.events.filter(e=>e.kind==='deploy').length,6);
});
test('Warfare: both server/client adapters reject cached and stale recall commands without clock or state mutation',()=>{
 for(const api of [online,serverOnline])for(const ranked of [false,true]){
  const s=api.startOnline(['Diamonds','Verd'],{ranked,universal:true,recallDeployment:true},rng,1000),i=s.turn;
  assert.equal(s.cfg.recallDeployment,undefined);
  const hand=[...s.players[i].hand],r=hand[1];hand.splice(1,1);
  assert.ok(api.applyOnlineAction(s,i,{action:'play',rank:r,handIndex:1},rng,1100));assert.deepEqual(s.players[i].hand,hand);
  s.recallDeployment=structuredClone(legacy);s.cfg.recallDeployment=true;
  const snapshot=structuredClone(s);
  for(const side of [i,1-i]){assert.equal(api.applyOnlineAction(s,side,{action:'recall-deploy'},rng,1101),false);assert.deepEqual(s,snapshot);const v=api.onlineView(s,side);assert.ok(!Object.hasOwn(v,'recallDeployment'));assert.ok(!JSON.stringify(v).includes('previousPlayers'));}
  assert.ok(api.applyOnlineAction(s,1-i,{action:'play',rank:s.players[1-i].hand[0]},rng,1200));assert.equal(s.recallDeployment,undefined);
  assert.deepEqual(s.players[i].hand,hand);assert.equal(s.turn,i);
  assert.ok(api.advanceOnlineClock(s,Date.parse(s.clock.deadline),rng));
 }
});
function table(targets,parallelCombat=true){
 let s=startTableMatch(Object.keys(targets).map((id,i)=>({id,faction:['Diamonds','Verd','Boffin','Afton Down','Diamonds'][i%5]})),{now:1000,rng,arsenal:true,careerFlow:true,specialized:true,universal:true,parallelCombat});
 if(s.phase==='targeting')for(const [id,target] of Object.entries(targets))s=applyTableAction(s,id,{type:'target',target,version:s.version},s.updatedAt+1);return s;
}
const group=(s,id)=>s.combatGroups?.find(g=>g.ids.includes(id));
const act=(s,id,rank,handIndex)=>applyTableAction(s,id,{type:'play',rank:rank??tableMatchView(s,id).ownLegal[0],handIndex,version:s.version,round:s.round,phase:s.phase,turnToken:tableMatchView(s,id).turnToken},s.updatedAt+1);
const request=(s,id)=>({type:'recall-deploy',version:s.version,round:s.round,phase:s.phase,turnToken:group(s,id)?.token});
test('Tables duel, legacy sequential, and five-player shared-target deployments are final; stale snapshots are never exposed',()=>{
 for(const [targets,parallel] of [[{a:'b',b:'a'},true],[{a:'b',b:'a'},false],[{a:'b',b:'a',c:'b',d:'b',e:'b'},true]]){
  let s=table(targets,parallel),i=s.turn,hand=[...tableMatchView(s,i).ownHand],r=hand[1];hand.splice(1,1);
  s=act(s,i,r,1);assert.deepEqual(tableMatchView(s,i).ownHand,hand);
  const container=parallel?group(s,i):s;container.recallDeployment=structuredClone(legacy);
  const committed=structuredClone(s),req=request(s,i);
  for(const p of s.players){assert.ok(!Object.hasOwn(tableMatchView(s,p.id),'recallDeployment'));assert.equal(rebaseTableAction(s,p.id,req),null)}
  assert.throws(()=>applyTableAction(s,i,req,s.updatedAt+1),/Card deployment is final/);assert.deepEqual(s,committed);
  const next=parallel?group(s,i).turn:s.turn;s=act(s,next);assert.deepEqual(tableMatchView(s,i).ownHand,hand);assert.ok(!('recallDeployment' in s));assert.ok((s.combatGroups??[]).every(g=>!('recallDeployment' in g)));
 }
});
test('Independent simultaneous Tables groups still rebase legal deployment but cannot rebase recall',()=>{
 let s=table({a:'b',b:'a',c:'d',d:'c'}),i=group(s,'a').turn,j=group(s,'c').turn;
 const good={type:'play',rank:tableMatchView(s,j).ownLegal[0],version:s.version,round:s.round,phase:s.phase,turnToken:group(s,j).token};
 s=act(s,i);const old=request(s,i),rebased=rebaseTableAction(s,j,good);assert.ok(rebased);
 s=applyTableAction(s,j,rebased,s.updatedAt+1);assert.equal(rebaseTableAction(s,i,old),null);assert.ok(!tableMatchView(s,i).recallDeployment);assert.ok(!tableMatchView(s,j).recallDeployment);
 const due=s.deadline;s=advanceTableClock(s,due,rng);assert.ok(!tableMatchView(s,i).recallDeployment);
});
test('Duplicate ranks use the precise clicked hand index; rejected invalid index leaves state untouched',()=>{
 const s=solo(['Alien Collective','Verd']);s.players[0].hand=[core.DRONE,core.DEMON,core.DRONE,core.DEMON,core.DRONE];
 const before=structuredClone(s);assert.equal(core.play(s,0,core.DRONE,rng,core.DRONE,1),false);assert.deepEqual(s,before);assert.ok(core.play(s,0,core.DRONE,rng,core.DRONE,2));
 assert.deepEqual(s.players[0].hand,[core.DRONE,core.DEMON,core.DEMON,core.DRONE]);assert.equal(core.recallDeployedCard(s,0),false);
 let t=table({a:'b',b:'a'}),i=t.turn,p=t.players.find(p=>p.id===i);p.hand=[2,3,2,4,5];const saved=structuredClone(t);
 assert.throws(()=>act(t,i,2,1),/Card slot unavailable/);assert.deepEqual(t,saved);t=act(t,i,2,2);assert.deepEqual(tableMatchView(t,i).ownHand,[2,3,4,5]);
});
test('Cached UI compatibility exports cannot render a recall button or animate a return',async()=>{
 const ui=await import('./recall-deployment-ui.mjs');
 assert.equal(ui.recallButtonMarkup(),'');assert.equal(ui.recallHand(['a','b'],legacy),'ab');assert.doesNotThrow(()=>ui.syncRecallFade(null,'match',legacy));assert.doesNotThrow(()=>ui.captureRecallFlight(null)(null));
});
