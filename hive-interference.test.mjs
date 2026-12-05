import assert from 'node:assert/strict';
import test from 'node:test';
import {ALIEN,DRONE,DEMON,start,play,beginCommand,next,ready,useInfiltration} from './engine-v1047.mjs';
const RNG=()=>.13;
function match(pair=[ALIEN,'Afton Down'],config={}){
 const s=start(pair,{life:40,hiveInterference:true,infiltration:true,phasedRounds:true,...config},RNG);
 s.turn=s.leader=0;
 return s;
}
function engage(s,own,enemy){
 const plans=[[...own],[...enemy]];
 s.players.forEach((p,i)=>p.hand=[...plans[i]]);
 for(let n=0;s.phase==='play';n++){
  assert.ok(n<10);
  const i=s.turn;assert.equal(play(s,i,plans[i].shift(),RNG),true);
 }
}
for(const [word,enemy,expected] of [['win',[2,3,5],1],['loss',[8,9,10],-1],['tie',[5,7,10],0]])test('two Demons reduce only newly earned CP on a '+word,()=>{
 const s=match();
 s.players[1].cp=11;
 engage(s,[DEMON,DEMON,DRONE],enemy);
 assert.equal(Math.sign(s.result.scores[0]-s.result.scores[1]),expected);
 assert.equal(s.players[1].cp,14);
 assert.equal(s.players[0].cp,0);
 assert.deepEqual(s.result.hiveInterference,{side:0,affected:1,normal:5,awarded:3});
});
test('works when the Collective is the opponent and three Demons do not stack',()=>{
 const s=match(['Afton Down',ALIEN]);
 engage(s,[5,7,10],[DEMON,DEMON,DEMON]);
 assert.equal(s.players[0].cp,3);
 assert.equal(s.result.hiveInterference.side,1);
});
test('effect is per round, not until the opponent spends their CP',()=>{
 const s=match();
 engage(s,[DEMON,DEMON,DRONE],[5,7,10]);
 assert.ok(beginCommand(s));assert.ok(next(s,RNG));assert.ok(ready(s,RNG));
 engage(s,[DRONE,DRONE,DEMON],[5,7,10]);
 assert.equal(s.players[1].cp,8);
 assert.equal(s.result.hiveInterference,undefined);
});
test('no CP suppression for non-earning factions, terminal rounds, or an older rule config',()=>{
 for(const s of [match([ALIEN,'Predator']),match([ALIEN,ALIEN]),match([ALIEN,'Afton Down'],{rounds:1}),match([ALIEN,'Afton Down'],{hiveInterference:false})]){
  const b=s.players[1].faction,ranks=b===ALIEN?[DEMON,DEMON,DRONE]:b==='Predator'?[212,213]:[5,7,10];
  engage(s,[DEMON,DEMON,DRONE],ranks);
  assert.equal(s.result.hiveInterference,undefined);
  assert.equal(s.players[1].cp,b==='Afton Down'&&s.phase!=='end'?5:0);
 }
});
test('a later Infiltration swap does not undo a Demon the Collective deployed',()=>{
 const s=match();
 s.round=3;
 const [a,b]=s.players;
 a.hand=[DEMON,DEMON,DRONE];b.hand=[2,7,9];
 b.ability='infiltration';b.infiltrationReady=true;
 assert.ok(play(s,0,DEMON,RNG));assert.ok(useInfiltration(s,1));
 for(const [i,r] of [[0,DEMON],[1,7],[0,DRONE],[1,9]])assert.ok(play(s,i,r,RNG));
 assert.deepEqual(a.played,[2,DEMON,DRONE]);
 assert.equal(s.result.hiveInterference.awarded,3);
});
