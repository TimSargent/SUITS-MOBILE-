import test from 'node:test';
import assert from 'node:assert/strict';
import {start,buy,next,ready,play,useInfiltration,infiltrationShop,infiltrationTarget,ALIEN,DRONE,DEMON,QUEEN,deploymentLimit} from './engine-v1017.mjs';

const rng=()=>0.4;
function upcoming(round,leader=0,{hasTwo=true,drawTwo=false,life=60,cp=10,alien=false}={}){
 const s=start(['Diamonds',alien?ALIEN:'Boffin'],{life,infiltration:true},rng);
 s.round=round-1;s.leader=leader;s.phase='shop';
 Object.assign(s.players[0],{hand:hasTwo?[2,4,7,9,13]:drawTwo?[4,7,9,13]:[4,7,9,11,13],deck:[3,6,8,10,12,14,...(drawTwo?[2]:[])],cp});
 Object.assign(s.players[1],{hand:[2,4,6,11,14],deck:[3,5,7,8,9,10,12,13],cp});
 return s;
}
test('10 CP, Round 3 or later, and opponent must lead',()=>{
 for(const round of [3,4,5]){
  const s=upcoming(round);
  assert.equal(infiltrationShop(s,0).cost,10);
  assert.equal(buy(s,0,'infiltration'),true);
  assert.equal(s.players[0].cp,0);
 }
 for(const s of [upcoming(2),upcoming(3,1),upcoming(3,0,{cp:9})]){
  assert.equal(buy(s,0,'infiltration'),false);
 }
});
test('a pre-round refill 2 qualifies; no 2 results in a refund and cannot be armed later',()=>{
 const drawn=upcoming(3,0,{hasTwo:false,drawTwo:true});
 assert.ok(buy(drawn,0,'infiltration'));assert.ok(next(drawn,rng));assert.ok(ready(drawn,rng));
 assert.ok(play(drawn,1,14));assert.deepEqual(infiltrationTarget(drawn,0),{rank:14,slot:0});
 const empty=upcoming(3,0,{hasTwo:false});
 assert.ok(buy(empty,0,'infiltration'));assert.ok(next(empty,rng));assert.ok(ready(empty,rng));
 assert.equal(empty.players[0].cp,10);
 assert.equal(empty.players[0].infiltrationRefunded,true);
 empty.players[0].hand.push(2);
 assert.ok(play(empty,1,14));assert.equal(useInfiltration(empty,0),false);
});
test('wait for any eligible reply, swap last deployed card, then return cards to original decks',()=>{
 const s=upcoming(3);assert.ok(buy(s,0,'infiltration'));assert.ok(next(s,rng));assert.ok(ready(s,rng));
 assert.equal(useInfiltration(s,0),false);
 assert.ok(play(s,1,6));assert.ok(play(s,0,4));
 assert.ok(play(s,1,14));assert.deepEqual(infiltrationTarget(s,0),{rank:14,slot:1});
 assert.ok(useInfiltration(s,0));
 assert.deepEqual(s.players.map(p=>[...p.played]),[[4,14],[6,2]]);
 assert.equal(useInfiltration(s,0),false);
 assert.ok(play(s,1,11));assert.ok(play(s,0,7));
 assert.deepEqual(s.result.cards,[[4,14,7],[6,2,11]]);
 assert.equal(s.result.infiltration.rank,14);
 assert.ok(next(s,rng));
 assert.ok(s.players[0].discard.includes(2));assert.ok(!s.players[0].discard.includes(14));
 assert.ok(s.players[1].discard.includes(14));
 assert.equal(s.infiltrationSwap,undefined);
});
test('playing the 2 normally does not swap',()=>{
 const s=upcoming(4);assert.ok(buy(s,0,'infiltration'));assert.ok(next(s,rng));assert.ok(ready(s,rng));
 assert.ok(play(s,1,14));assert.ok(play(s,0,2));
 assert.deepEqual(s.players.map(p=>[...p.played]),[[2],[14]]);
 assert.equal(s.infiltrationSwap,undefined);
});

test('stealing a Drone keeps its original swarm trigger but uses switched scores',()=>{
 const s=upcoming(3,0,{alien:true});
 assert.ok(buy(s,0,'infiltration'));assert.ok(next(s,rng));assert.ok(ready(s,rng));
 s.players[1].hand=[DRONE,DRONE,DRONE,QUEEN,DEMON]; s.players[1].deck=[DEMON];
 assert.ok(play(s,1,DRONE));assert.ok(useInfiltration(s,0));
 assert.ok(play(s,1,DRONE));assert.ok(play(s,0,4));
 assert.ok(play(s,1,DRONE));assert.equal(deploymentLimit(s.players[1]),4);assert.ok(play(s,0,7));
 assert.ok(play(s,1,QUEEN));assert.equal(deploymentLimit(s.players[1]),5);
 assert.ok(play(s,1,DEMON));assert.deepEqual(s.result.cards,[[DRONE,4,7],[2,DRONE,DRONE,QUEEN,DEMON]]);
 assert.equal(s.result.details[1].base,25);
});
