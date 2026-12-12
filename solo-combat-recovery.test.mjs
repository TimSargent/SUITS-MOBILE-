import assert from 'node:assert/strict';
import {test} from 'node:test';
import {start,play,recoverCombatTurn,beginCommand,next,ready,canDeployRank,factions} from './suits-core.mjs';
const base=()=>start(['Afton Down','Verd'],{life:100,rounds:5,phasedRounds:true},()=>.4);
test('legal turn unchanged; empty or completed seat skipped',()=>{
 let s=base();s.turn=0;assert.equal(recoverCombatTurn(s),false);
 s.players[0].hand=[];assert.equal(recoverCombatTurn(s),true);assert.equal(s.turn,1);
 s=base();s.players[0].played=[2,3,4];s.turn=0;assert.equal(recoverCombatTurn(s),true);assert.equal(s.turn,1);
});
test('completed engagement settles only once',()=>{
 const s=base();s.players.forEach(p=>{p.hand=[];p.played=[2,3,4]});
 assert.equal(recoverCombatTurn(s),true);assert.equal(s.phase,'resolve');assert.equal(s.log.length,1);
 assert.equal(recoverCombatTurn(s),false);assert.equal(s.log.length,1);
});
test('pending sabotage cannot be bypassed',()=>{
 const s=base();s.sabotagePending={actor:1,target:0};s.players[0].hand=[];
 assert.equal(recoverCombatTurn(s),false);
});
test('Verd opening 5 passes legal turn to Afton Down',()=>{
 const s=base();s.turn=1;s.players[1].hand=[5,6,7,8,9];s.players[0].hand=[2,3,4,10,11];
 assert.equal(play(s,1,5),true);assert.equal(s.turn,0);assert.equal(s.players[1].played.length,1);
});
test('3000 human-faction matches complete without stalled deployment',()=>{
 let seed=123;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<3000;i++){
  const s=start([factions[i%4],factions[(i>>2)%4]],{life:100,rounds:5,phasedRounds:true,aftonStraight:true},rng);
  for(let j=0;j<5;j++){let count=0;while(s.phase==='play'){assert.ok(++count<=20);const p=s.players[s.turn],r=p.hand.find(r=>canDeployRank(p,r));if(r===undefined){assert.equal(recoverCombatTurn(s),true);continue}assert.equal(play(s,s.turn,r),true)}
   if(s.phase==='end')break;assert.equal(beginCommand(s),true);assert.equal(next(s,rng),true);assert.equal(ready(s,rng),true);
  }
  assert.equal(s.phase,'end');
 }
});
