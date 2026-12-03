import assert from "node:assert/strict";
import {test} from "node:test";
import * as previous from "./engine-v1012.mjs";
import {ALIEN,DRONE,DEMON,QUEEN,value,label,bonus,shopFor,start,play,next,ready,buy,chooseAlienCard,deploymentLimit,factions,simulate} from "./engine-v1016.mjs";

const rng32=seed=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32};
const classic=["Diamonds","Verd","Afton Down","Boffin"];
const humanHand=[2,4,7,9,11];
const playSequence=(s,moves)=>{for(const [i,r] of moves){assert.equal(s.turn,i);assert.equal(play(s,i,r),true)}};
const setHands=(s,aliens,leader=0)=>{
 s.players[0].hand=[...humanHand];s.players[1].hand=[...aliens];s.leader=s.turn=leader;
};

test("alien deck has 7 Drones, 5 Demons, 1 Queen and no human CP shop",()=>{
 assert.deepEqual(factions,classic);
 const [,alien]=start(["Diamonds",ALIEN],{},rng32(73)).players;
 const cards=[...alien.deck,...alien.hand];
 assert.equal(alien.hand.length,5);
 assert.equal(cards.length,13);
 assert.deepEqual([DRONE,DEMON,QUEEN].map(r=>cards.filter(c=>c===r).length),[7,5,1]);
 assert.deepEqual([DRONE,DEMON,QUEEN].map(value),[6,8,3]);
 assert.deepEqual([DRONE,DEMON,QUEEN].map(label),["Drone","Demon","Queen"]);
 assert.deepEqual(shopFor(ALIEN),[]);
 assert.equal(bonus(ALIEN,[DEMON,DRONE,QUEEN],[]),0);
 assert.equal(bonus("Diamonds",[7],[DRONE]),0);
 assert.equal(bonus("Diamonds",[7],[DEMON]),3);
 assert.equal(bonus("Afton Down",[6,8,3],[DRONE,DEMON,QUEEN]),0);
});

for(const leader of [0,1])test("three Drones followed by Queen and Demon stack to 29, leader "+leader,()=>{
 const s=start(["Verd",ALIEN],{life:35},rng32(71));
 setHands(s,[DRONE,DRONE,DRONE,QUEEN,DEMON],leader);
 const enemy=s.players[1];
 enemy.deck=[DEMON];
 for(let j=0;j<3;j++)playSequence(s,leader===0?[[0,humanHand[j]],[1,DRONE]]:[[1,DRONE],[0,humanHand[j]]]);
 assert.equal(s.phase,"play");
 assert.equal(s.turn,1);
 assert.equal(deploymentLimit(enemy),4);
 assert.equal(play(s,1,QUEEN),true);
 assert.equal(enemy.deck.length,0);
 assert.equal(enemy.hand.length,2);
 assert.equal(s.turn,1);
 assert.equal(deploymentLimit(enemy),5);
 assert.equal(play(s,1,DEMON),true);
 assert.equal(s.phase,"shop");
 assert.deepEqual(s.result.scores,[15,29]);
 assert.deepEqual(s.result.rawDamage,[14,0]);
 assert.deepEqual(s.result.damage,[14,0]);
 assert.deepEqual(s.result.life,[21,35]);
 assert.deepEqual(s.players.map(p=>p.cp),[5,0]);
 assert.equal(buy(s,1,"shield"),false);
});

test("Queen grants the very next move, then play alternates again",()=>{
 const s=start(["Verd",ALIEN],{life:35},rng32(7));
 setHands(s,[QUEEN,DEMON,DEMON,DEMON,DRONE],1);
 s.players[1].deck=[DEMON];
 playSequence(s,[[1,QUEEN]]);
 assert.equal(play(s,0,2),false,"human cannot cut in immediately after the Queen");
 playSequence(s,[[1,DEMON],[0,2],[1,DEMON],[0,4],[1,DEMON],[0,7]]);
 assert.equal(s.phase,"shop");
 assert.deepEqual(s.result.cards[1],[QUEEN,DEMON,DEMON,DEMON]);
});

test("a lone Queen doesn't lock play when there is nothing to draw",()=>{
 const s=start(["Verd",ALIEN],{life:40},rng32(15));
 setHands(s,[QUEEN],1);
 s.players[1].deck=[];s.players[1].discard=[];
 playSequence(s,[[1,QUEEN],[0,2],[0,4],[0,7]]);
 assert.equal(s.phase,"shop");
 assert.deepEqual(s.result.cards[1],[QUEEN]);
});

test("Queen draw recycles the discard pile deterministically",()=>{
 const s=start(["Diamonds",ALIEN],{life:35},rng32(71));
 setHands(s,[QUEEN],1);
 s.players[1].deck=[];s.players[1].discard=[DEMON];
 playSequence(s,[[1,QUEEN],[1,DEMON]]);
 assert.equal(s.turn,0);
 assert.deepEqual(s.players[1].discard,[]);
});

test("swarm is once per engagement; reset on the next round",()=>{
 const s=start(["Diamonds",ALIEN],{life:60},rng32(77));
 setHands(s,[DRONE,DRONE,DRONE,DRONE,DRONE],1);
 playSequence(s,[[1,DRONE],[0,2],[1,DRONE],[0,4],[1,DRONE],[0,7],[1,DRONE]]);
 assert.equal(s.phase,"shop");
 assert.equal(s.result.cards[1].length,4);
 assert.equal(next(s,rng32(23)),true);
 assert.equal(deploymentLimit(s.players[1]),3);
 assert.equal(ready(s,rng32(55)),true);
 assert.equal(s.turn,0);
});

test("alien bot chooses swarm over greedy Demon and can choose Queen for four cards",()=>{
 const s=start(["Diamonds",ALIEN],{life:60},rng32(77));
 setHands(s,[DRONE,DRONE,DRONE,DEMON,DEMON],1);
 assert.equal(chooseAlienCard(s,1),DRONE);
 setHands(s,[QUEEN,DEMON,DEMON,DEMON,DEMON],1);
 s.players[1].deck=[DRONE,DEMON];
 assert.equal(chooseAlienCard(s,1),QUEEN);
 s.players[1].deck.reverse();
 assert.equal(chooseAlienCard(s,1),QUEEN);
});

test("human shields still absorb 1:1 score difference against aliens",()=>{
 const s=start(["Diamonds",ALIEN],{life:40},rng32(77));
 setHands(s,[DEMON,DEMON,DEMON],1);
 s.players[0].ability="shield";
 playSequence(s,[[1,DEMON],[0,2],[1,DEMON],[0,4],[1,DEMON],[0,7]]);
 assert.deepEqual(s.result.scores,[16,24]);
 assert.deepEqual(s.result.rawDamage,[8,0]);
 assert.deepEqual(s.result.blocked,[3,0]);
 assert.deepEqual(s.result.damage,[5,0]);
});

test("normal faction simulations match 1.0.12 exactly; alien games finish",()=>{
 for(const f of classic)for(let seed=1;seed<=30;seed++){
  const matchup=[f,classic[seed%classic.length]],styles=["adaptive","legendary"];
  assert.deepEqual(simulate(matchup,styles,rng32(seed)),previous.simulate(matchup,styles,rng32(seed)));
  const s=simulate([f,ALIEN],styles,rng32(seed));
  assert.equal(s.phase,"end");
  assert.ok(s.log.length<=5);
  s.log.forEach(r=>{assert.equal(r.cards[0].length,3);assert.ok(r.cards[1].length>=3&&r.cards[1].length<=5)});
 }
});
