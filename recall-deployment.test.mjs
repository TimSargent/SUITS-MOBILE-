import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as core from './suits-core.mjs';
import {beginTrace} from './match-replay-v1075.mjs';
import {startOnline,applyOnlineAction,onlineView,advanceOnlineClock} from './pvp-core-adapter-v1115.mjs';
import {startTableMatch,tableMatchView,applyTableAction,rebaseTableAction,advanceTableClock} from './supabase/functions/suits-pvp/tables-engine.mjs';
const rng=()=>.11;
function solo(f=['Diamonds','Verd'],cfg={}){
 const s=core.start(f,{...core.standardRules(),recallDeployment:true,universal:true,...cfg},rng);s.turn=0;beginTrace(s,'test');return s;
}
test('Career/Competitive restore exact hand, score, signature, trace, CP, HP and turn; reject duplicate recall',()=>{
 for(const faction of ['Diamonds','Verd','Boffin','Afton Down','Alien Collective','Crystalline']){
  const s=solo([faction,'Verd']),p=s.players[0],rank=p.hand.find((r,i)=>i>0&&r!==core.QUEEN&&core.canDeployRank(p,r));
  assert.ok(rank,faction);const before=structuredClone(s.players),events=s.trace.events.length,index=p.hand.indexOf(rank);
  assert.ok(core.play(s,0,rank,rng));assert.deepEqual(core.recallDeploymentView(s,0),{index,slot:0,rank},faction);assert.equal(core.recallDeploymentView(s,1),null);
  assert.ok(core.recallDeployedCard(s,0));assert.deepEqual(s.players,before);assert.equal(s.trace.events.length,events);assert.equal(s.turn,0);assert.equal(core.recallDeployedCard(s,0),false);
 }
});
test('opposition response locks prior card; rejected play does not; Queen draw and boost activation are irreversible',()=>{
 let s=solo();const p=s.players[0],r=p.hand[1];assert.ok(core.play(s,0,r,rng));assert.equal(core.play(s,1,999,rng),false);assert.ok(core.recallDeploymentView(s,0));assert.ok(core.play(s,1,s.players[1].hand[0],rng));assert.equal(core.recallDeployedCard(s,0),false);
 s=solo(['Alien Collective','Verd']);s.players[0].hand=[core.QUEEN,core.DRONE,core.DEMON];s.players[0].deck=[core.DRONE];assert.ok(core.play(s,0,core.QUEEN,rng));assert.equal(core.recallDeploymentView(s,0),null);
 s=solo(['Boffin','Verd']);s.players[0].ability='overclock';s.players[0].target=s.players[0].hand[0];assert.ok(core.play(s,0,s.players[0].target,rng));assert.equal(core.recallDeploymentView(s,0),null);
});
test('online authoritative action outside own turn, private projection, original deadline, stale and timed-out recalls',()=>{
 let s=startOnline(['Diamonds','Verd'],{universal:true,recallDeployment:true},rng,1000),i=s.turn;const deadline=s.clock.deadline,hand=[...s.players[i].hand],r=hand[1];assert.ok(applyOnlineAction(s,i,{action:'play',rank:r},rng,1100));
 assert.equal(onlineView(s,i).recallDeployment.index,1);assert.ok(!onlineView(s,1-i).recallDeployment);
 assert.ok(!JSON.stringify(onlineView(s,i)).includes('previousPlayers'));assert.ok(!JSON.stringify(onlineView(s,1-i)).includes('previousPlayers'));
 assert.equal(applyOnlineAction(s,1-i,{action:'recall-deploy'},rng,1101),false);
 assert.ok(applyOnlineAction(s,i,{action:'recall-deploy'},rng,1200));assert.deepEqual(s.players[i].hand,hand);assert.equal(s.clock.deadline,deadline);assert.equal(s.turn,i);
 assert.equal(applyOnlineAction(s,i,{action:'recall-deploy'},rng,1201),false);
 assert.ok(applyOnlineAction(s,i,{action:'play',rank:r},rng,1300));assert.ok(applyOnlineAction(s,1-i,{action:'play',rank:s.players[1-i].hand[0]},rng,1400));assert.equal(applyOnlineAction(s,i,{action:'recall-deploy'},rng,1401),false);
 s=startOnline(['Diamonds','Verd'],{recallDeployment:true},rng,1000);i=s.turn;const expired=Date.parse(s.clock.deadline);assert.ok(applyOnlineAction(s,i,{action:'play',rank:s.players[i].hand[0]},rng,expired-1));assert.equal(applyOnlineAction(s,i,{action:'recall-deploy'},rng,expired),false);advanceOnlineClock(s,Date.parse(s.clock.deadline),rng);assert.equal(s.recallDeployment?.originalDeadline,undefined);
});
function table(targets,parallelCombat=true){
 let s=startTableMatch(Object.keys(targets).map((id,i)=>({id,faction:['Diamonds','Verd','Boffin','Afton Down'][i%4]})),{now:1000,rng,arsenal:true,careerFlow:true,specialized:true,universal:true,parallelCombat});
 if(s.phase==='targeting')for(const [id,target] of Object.entries(targets))s=applyTableAction(s,id,{type:'target',target,version:s.version},s.updatedAt+1);return s;
}
const group=(s,id)=>s.combatGroups?.find(g=>g.ids.includes(id));
const act=(s,id,rank)=>applyTableAction(s,id,{type:'play',rank:rank??tableMatchView(s,id).ownLegal[0],version:s.version,round:s.round,phase:s.phase,turnToken:tableMatchView(s,id).turnToken},s.updatedAt+1);
const request=(s,id)=>({type:'recall-deploy',version:s.version,round:s.round,phase:s.phase,turnToken:tableMatchView(s,id).recallDeployment?.token});
test('Tables restores exact slot and original deadline in a duel and nonparallel table',()=>{
 for(const parallel of [true,false]){
  let s=table({a:'b',b:'a'},parallel),i=s.turn,p=s.players.find(p=>p.id===i),hand=[...p.hand],before=structuredClone(p),deadline=tableMatchView(s,i).deadline;
  s=act(s,i,hand[1]);const m=tableMatchView(s,i).recallDeployment;assert.equal(m.index,1);assert.ok(!tableMatchView(s,s.players.find(p=>p.id!==i).id).recallDeployment);assert.ok(!JSON.stringify(tableMatchView(s,i)).includes('previous'));
  const req=request(s,i);s=applyTableAction(s,i,req,s.updatedAt+1);assert.deepEqual(s.players.find(p=>p.id===i),before);assert.equal(tableMatchView(s,i).deadline,deadline);assert.equal(tableMatchView(s,i).turn,i);assert.equal(rebaseTableAction(s,i,req),null);
 }
});
test('Tables independent groups do not lock recall; relevant group action and old turn token do',()=>{
 let s=table({a:'b',b:'a',c:'d',d:'c'}),i=group(s,'a').turn,j=group(s,'c').turn;
 s=act(s,i);const req=request(s,i);s=act(s,j);
 const rebased=rebaseTableAction(s,i,req);assert.ok(rebased);s=applyTableAction(s,i,rebased,s.updatedAt+1);assert.equal(group(s,i).turn,i);assert.equal(rebaseTableAction(s,i,req),null);assert.ok(tableMatchView(s,j).recallDeployment);
 s=act(s,i);const late=request(s,i);s=act(s,group(s,i).turn);assert.equal(rebaseTableAction(s,i,late),null);
});
test('Tables shared target lock, deadline and auto-deployment prevent invalid recall',()=>{
 let s=table({a:'b',b:'a',c:'b'}),i=s.turn;s=act(s,i);const req=request(s,i);s=act(s,group(s,i).turn);assert.equal(rebaseTableAction(s,i,req),null);
 s=table({a:'b',b:'a'});i=s.turn;const deadline=tableMatchView(s,i).deadline;s=applyTableAction(s,i,{type:'play',rank:tableMatchView(s,i).ownLegal[0],version:s.version},deadline-1);
 assert.throws(()=>applyTableAction(s,i,request(s,i),deadline),/Recall window closed/);
 s=advanceTableClock(s,tableMatchView(s,i).deadline,rng);assert.ok(!tableMatchView(s,i).recallDeployment);
});

// Supabase JSONB can reorder every object's keys, not just the root.
const persisted=value=>JSON.parse(JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort((a,b)=>a.length-b.length||a.localeCompare(b)).map(k=>[k,v[k]])):v));
test('Warfare and Tables recall survive JSONB persistence and restore exact cards',()=>{
 let s=startOnline(['Diamonds','Verd'],{recallDeployment:true},rng,1000),i=s.turn,hand=[...s.players[i].hand];
 assert.ok(applyOnlineAction(s,i,{action:'play',rank:hand[1]},rng,1001));s=persisted(s);
 assert.ok(onlineView(s,i).recallDeployment);assert.ok(applyOnlineAction(s,i,{action:'recall-deploy'},rng,1002));assert.deepEqual(s.players[i].hand,hand);
 let t=table({a:'b',b:'a'});i=t.turn;hand=[...tableMatchView(t,i).ownHand];t=persisted(act(t,i,hand[1]));assert.ok(tableMatchView(t,i).recallDeployment);t=applyTableAction(t,i,request(t,i),t.updatedAt+1);assert.deepEqual(tableMatchView(t,i).ownHand,hand);
});

test('duplicate-ranked units use the exact clicked slot, not the first matching rank',()=>{
 const s=solo(['Alien Collective','Verd']);s.players[0].hand=[core.DRONE,core.DEMON,core.DRONE,core.DEMON,core.DRONE];
 const before=[...s.players[0].hand];assert.equal(core.play(s,0,core.DRONE,rng,core.DRONE,1),false);assert.ok(core.play(s,0,core.DRONE,rng,core.DRONE,2));
 assert.deepEqual(s.players[0].hand,[core.DRONE,core.DEMON,core.DEMON,core.DRONE]);assert.equal(core.recallDeploymentView(s,0).index,2);assert.ok(core.recallDeployedCard(s,0));assert.deepEqual(s.players[0].hand,before);
 let t=table({a:'b',b:'a'}),i=t.turn,player=t.players.find(p=>p.id===i);player.hand=[2,3,2,4,5];
 assert.throws(()=>applyTableAction(t,i,{type:'play',rank:2,handIndex:1,version:t.version},t.updatedAt+1),/Card slot unavailable/);
 t=applyTableAction(t,i,{type:'play',rank:2,handIndex:2,version:t.version},t.updatedAt+1);assert.equal(tableMatchView(t,i).recallDeployment.index,2);t=applyTableAction(t,i,request(t,i),t.updatedAt+1);assert.deepEqual(tableMatchView(t,i).ownHand,[2,3,2,4,5]);
});

test('second and third ordinary deployments are recallable; final resolution and resolved Mimic copies are not',()=>{
 let s=solo();
 for(let n=0;n<3;n++){
  const hand=[...s.players[0].hand],rank=hand[0],before=structuredClone(s.players);
  assert.ok(core.play(s,0,rank,rng));assert.ok(core.recallDeploymentView(s,0),'deployment '+(n+1));assert.ok(core.recallDeployedCard(s,0));assert.deepEqual(s.players,before);
  assert.ok(core.play(s,0,rank,rng));assert.ok(core.play(s,1,s.players[1].hand[0],rng));
 }
 assert.notEqual(s.phase,'play');assert.equal(core.recallDeploymentView(s,1),null);
 s=solo(['Diamonds','Mimics']);s.players[0].played=[3];s.players[1].played=[core.M4];s.players[1].pendingCopies=[0];
 assert.ok(core.play(s,0,s.players[0].hand[0],rng));assert.equal(core.recallDeploymentView(s,0),null);
});

test('passive recall appearance fades once per opportunity and resets on committed state',async()=>{
 const {syncRecallFade}=await import('./recall-deployment-ui.mjs');
 const make=()=>({classList:new Set()});
 let button=make();const root={querySelector:()=>button},r={index:1,slot:0,rank:8};
 syncRecallFade(root,'match:1',r);assert.ok(button.classList.has('recall-enter'));
 button=make();syncRecallFade(root,'match:1',r);assert.ok(!button.classList.has('recall-enter'));
 button=null;syncRecallFade(root,'match:1',null);
 button=make();syncRecallFade(root,'match:1',r);assert.ok(button.classList.has('recall-enter'));
 button=make();syncRecallFade(root,'match:2',r);assert.ok(button.classList.has('recall-enter'));
});
