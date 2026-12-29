import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from './suits-core.mjs';
import {physicalCoordinates,physicalToken,physicalDeck,mapPrinted,tag,printed,chooseDiscard} from './universal-abilities-v1155.mjs';
import {grow} from './new-races-v1109.mjs';
import {physicalCardFromSnapshot,recordPhysicalDeployment,finishPhysicalRound} from './physical-card-legacy-v1236.mjs';
import {startOnline,advanceOnlineClock,applyOnlineAction,onlineStatus} from './pvp-core-adapter-v1115.mjs';
import {startTableMatch,advanceTableClock,tableMatchView} from './supabase/functions/suits-pvp/tables-engine.mjs';
import {beginTrace,trace,soloReceipt} from './match-replay-v1075.mjs';
import {cleanReplay} from './supabase/functions/suits-dev-room/replays.mjs';
const F=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
const seeded=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const restore=s=>JSON.parse(JSON.stringify(s));
function verify(rounds,factions){
 assert.ok(rounds.length);
 for(const r of rounds){
  assert.ok(Array.isArray(r.physicalLegacy));assert.ok(r.physicalLegacy.length);
  const unique=new Set();
  for(const e of r.physicalLegacy){
   assert.equal(e.faction,factions[e.seat]);assert.ok(e.position>=1&&e.position<=13);
   assert.ok(!unique.has(e.seat+':'+e.position));unique.add(e.seat+':'+e.position);
   assert.deepEqual(physicalCoordinates(physicalToken(e.faction,e.seat,e.position,e.rank)),{seat:e.seat,position:e.position,faction:e.faction,rank:e.rank});
   assert.ok(!e.finalBlow||e.roundFinisher);assert.ok(!e.roundFinisher||e.deployed);
  }
 }
}
test('every physical card has one immutable match slot; repeated units and mirrored factions are distinct',()=>{
 for(const f of F){
  const s=core.start([f,f],{physicalIdentity:1,universal:true},seeded(11));
  for(const [i,p] of s.players.entries()){
   const tokens=[...p.hand,...p.deck];assert.equal(new Set(tokens).size,13);
   assert.deepEqual(tokens.map(r=>physicalCoordinates(r,i,f).position).sort((a,b)=>a-b),Array.from({length:13},(_,i)=>i+1));
   for(const r of tokens){const id=physicalCoordinates(r,i,f);const changed=tag(s,r,f,1,i);assert.deepEqual(physicalCoordinates(changed),id);
    if(f==='Crystalline'){const evolved=mapPrinted(changed,grow);assert.equal(physicalCoordinates(evolved).position,id.position);assert.equal(physicalCoordinates(evolved).seat,i);}
    assert.equal(physicalCardFromSnapshot([{faction:f,card_position:id.position,serial:42}],changed,i)?.serial,42);
    assert.equal(physicalCardFromSnapshot([{faction:f,card_position:id.position,serial:42}],changed,1-i),null);
   }
  }
 }
});
test('physical deployment identity survives transfer, revive, and duplicate ranks',()=>{
 const s=core.start(['Alien Collective','Alien Collective'],{physicalIdentity:1,universal:true},seeded(3));
 const a=physicalToken(F[4],0,1,106),b=physicalToken(F[4],0,2,106),c=physicalToken(F[4],1,1,106);
 s.players[0].discard=[a,b];s.players[0].hand=[];assert.ok(chooseDiscard(s,s.players[0],s.players[0].discard,'zombify',[0]));
 assert.equal(physicalCoordinates(s.players[0].hand[0]).position,1);
 recordPhysicalDeployment(s,0,a);recordPhysicalDeployment(s,0,b);recordPhysicalDeployment(s,1,c);
 s.players[0].played=[c,b];s.players[1].played=[a];
 const r={round:1,cards:[s.players[0].played,s.players[1].played],scores:[12,6],life:[15,9],damage:[0,6]};
 finishPhysicalRound(s,r);
 verify([r],[F[4],F[4]]);assert.equal(r.physicalLegacy.filter(e=>e.deployed).length,3);
 assert.ok(r.physicalLegacy.some(e=>e.seat===0&&e.position===1));assert.ok(r.physicalLegacy.some(e=>e.seat===1&&e.position===1));
});
test('solo Career, Competitive, custom HP practice: all ordered faction pairings complete with exact card evidence',()=>{
 for(const life of [15,33])for(const a of F)for(const b of F){
  const s=core.simulate([a,b],['adaptive','adaptive'],seeded(412),{...core.standardRules(),life,physicalIdentity:1,universal:true,crystalCP:true});
  assert.equal(s.phase,'end');verify(s.log,[a,b]);beginTrace(s,'1.2.34');
  for(let i=0;i<170;i++)trace(s,'play',0,{rank:s.players[0].played[0]});trace(s,'match-end',undefined);
  assert.equal(s.trace.events.at(-1).kind,'match-end');assert.equal(s.trace.events.length,160);
  for(const mode of ['career','competitive']){
   const replay=cleanReplay(restore(soloReceipt(s,'fixture',mode,'recruit')));
   assert.equal(replay.mode,life===15?mode:'practice');assert.equal(replay.physicalIdentity,1);
   assert.equal(replay.rounds.length,s.log.length);verify(replay.rounds,[a,b]);
  }
 }
});
test('Warfare: all 36 faction pairings and 16 ranked human pairings survive persisted server state',()=>{
 for(const ranked of [false,true])for(const a of F.slice(0,ranked?4:6))for(const b of F.slice(0,ranked?4:6)){
  const rng=seeded(103);let s=startOnline([a,b],{ranked,physicalIdentity:1,universal:true},rng,1000),steps=0,now=1000;
  while(onlineStatus(s)!=='finished'&&steps++<200){
   if(s.clock.stage==='combat'){const i=s.turn,r=core.botCard(s,i,'adaptive');assert.ok(applyOnlineAction(s,i,{action:'play',rank:r},rng,++now));}
   else{now=Date.parse(s.clock.deadline);assert.ok(advanceOnlineClock(s,now,rng));}
   s=restore(s);
  }
  assert.equal(onlineStatus(s),'finished');verify(s.log,[a,b]);
 }
});
test('Tables: six factions, 2–5 seats, duplicate alien and crystal mirror matches, persisted every phase',()=>{
 for(let n=2;n<=5;n++)for(let k=0;k<8;k++){
  const fs=Array.from({length:n},(_,i)=>k<6?F[(k+i)%6]:F[k-2]);
  const rng=seeded(801+k),seats=fs.map((f,i)=>({id:'p'+i,faction:f}));
  let s=startTableMatch(seats,{now:1000,rng,arsenal:true,careerFlow:true,specialized:true,aftonExpanded:true,universal:true,parallelCombat:true,physicalIdentity:1,startingHp:25});
  let steps=0;while(s.phase!=='finished'&&steps++<250){s=restore(advanceTableClock(s,s.deadline,rng));}
  assert.equal(s.phase,'finished');verify(s.history,fs);
  for(const p of s.players){const v=tableMatchView(s,p.id);assert.ok(v.players.every(x=>!('deck' in x)&&!('hand' in x)));}
 }
});
test('live observations admit exact serialized alien slots, never rank-only or wrong slot claims',async()=>{
 const {deploymentObservation}=await import('./card-inspector-v1167.mjs');
 const ctx={record:true,mode:'career',matchId:'test',round:1};
 for(const [f,rank,pos,prefix] of [[F[4],106,2,'ALIENCOLLECTIVE'],[F[5],470,2,'CRYSTALLINE']]){
  const card={faction:f,edition:1,serial:1,card_count:13,card_position:pos,owner_user_id:'u',card_id:prefix+'-01-00001-02'};
  const row={faction:f,rank,collectorId:card.card_id,rawRank:physicalToken(f,0,pos,rank)};
  assert.equal(deploymentObservation(row,[card],ctx)?.card_position,pos);
  assert.equal(deploymentObservation({...row,rawRank:rank},[card],ctx),null);
  assert.equal(deploymentObservation({...row,rawRank:physicalToken(f,0,1,rank)},[card],ctx),null);
 }
});
test('360 seeded matches preserve all settled scores and winners with identity enabled',()=>{
 for(let k=0;k<10;k++)for(const a of F)for(const b of F){
  const cfg={...core.standardRules(),universal:true,crystalCP:true};
  const before=core.simulate([a,b],['adaptive','adaptive'],seeded(k),cfg);
  const after=core.simulate([a,b],['adaptive','adaptive'],seeded(k),{...cfg,physicalIdentity:1});
  assert.deepEqual(after.log.map(r=>r.scores),before.log.map(r=>r.scores));assert.equal(after.winner,before.winner);
 }
});
