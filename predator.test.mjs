import assert from 'node:assert/strict';
import test from 'node:test';
import * as old from './engine-v1042.mjs';
import {ALIEN,start,play,ready,next,buy,shopFor,beginCommand,useInfiltration,applyRecon,deploymentLimit,value,label,simulate} from './engine-v1043.mjs';
import {PREDATOR,PREDATOR_DECK,canOpponentDiscardDeployed,nextPredatorStreak} from './predator-v1043.mjs';
import {cardAgainstAsymmetricDeck,soloRandomPool} from './solo-ai-v1043.mjs';
import {blank,settle} from './progression-v1027.mjs';

const seed=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
const all=[...old.factions,ALIEN,PREDATOR];
function deployFixture(s,hands,leader=0){
 s.players.forEach((p,i)=>p.hand=[...hands[i]]);
 s.turn=s.leader=leader;
 let n=0;
 while(s.phase==='play'){
  const i=s.turn;
  assert.ok(++n<=10);
  assert.equal(play(s,i,s.players[i].hand[0]),true);
 }
}
function advance(s){
 assert.equal(beginCommand(s),true);
 assert.equal(next(s),true);
 assert.equal(ready(s),true);
}
test('Predator has the exact 13-card deck and uses printed values, not human ranks',()=>{
 const [p]=start([PREDATOR,'Verd'],{},seed(7)).players;
 const full=[...p.hand,...p.deck];
 const counts=[212,213,214,215,216].map(r=>full.filter(c=>c===r).length);
 assert.deepEqual(counts,[6,3,2,1,1]);
 assert.equal(PREDATOR_DECK.length,13);
 assert.deepEqual([212,213,214,215,216].map(value),[12,13,14,15,16]);
 assert.equal(label(212),'12');
 assert.equal(label(12),'Q');
 assert.equal(value(12),10);
 assert.equal(deploymentLimit(p),2);
 assert.deepEqual(shopFor(PREDATOR),[]);
 assert.ok(!soloRandomPool('Verd').includes(PREDATOR));
});
test('both player positions cap at two deployments, with the third human play unopposed',()=>{
 for(const side of [0,1])for(const leader of [0,1]){
  const s=start(side===0?[PREDATOR,'Verd']:['Verd',PREDATOR],{life:60},seed(8));
  s.players[side].hand=[212,213,214];
  s.players[1-side].hand=[2,3,4,5];
  s.turn=s.leader=leader;
  while(s.phase==='play'){
   const i=s.turn;
   if(s.players[side].played.length===2){
    assert.equal(i,1-side);
    assert.equal(play(s,side,214),false);
   }
   assert.equal(play(s,i,s.players[i].hand[0]),true);
  }
  assert.equal(s.result.cards[side].length,2);
  assert.equal(s.result.cards[1-side].length,3);
  assert.equal(s.players[side].cp,0);
  assert.equal(s.players[1-side].cp,5);
  assert.equal(buy(s,side,'infiltration'),false);
 }
});
test('loss bonus grows on consecutive losses, applies to both cards, and resets on a win or tie',()=>{
 const s=start([PREDATOR,'Verd'],{life:90,phasedRounds:true},seed(11));
 for(const [i,enemy] of [[0,[10,11,12]],[1,[10,11,12]],[2,[7,8,10]]]){
  deployFixture(s,[[212,212,214],enemy],i%2);
  assert.deepEqual(s.result.details[0].predator,{perCard:i,total:2*i});
  assert.equal(s.result.scores[0],24+2*i);
  assert.equal(s.players[0].lossStreak,i<2?i+1:0);
  advance(s);
 }
 deployFixture(s,[[212,212],[9,10,8]],1);
 assert.equal(s.result.details[0].predator.perCard,0);
 assert.equal(nextPredatorStreak(3,28,28),0);
});
test('predators cannot be discarded from the field; swap keeps both in play and cleanup restores owners',()=>{
 const s=start([PREDATOR,'Verd'],{life:60,infiltration:true},seed(11));
 s.round=3;s.turn=s.leader=0;
 const [p,h]=s.players;
 p.hand=[216,212,213];h.hand=[2,7,8,9];
 h.ability='infiltration';h.infiltrationReady=true;
 assert.equal(play(s,0,216),true);
 assert.equal(canOpponentDiscardDeployed(s,0,0),false);
 assert.equal(useInfiltration(s,1),true);
 assert.deepEqual(p.played,[2]);
 assert.deepEqual(h.played,[216]);
 assert.equal(canOpponentDiscardDeployed(s,1,0),false);
 assert.equal(canOpponentDiscardDeployed(s,0,0),true);
 for(const [i,r] of [[0,212],[1,7],[1,8]])assert.equal(play(s,i,r),true);
 assert.equal(next(s,seed(90)),true);
 assert.ok(p.discard.includes(216));
 assert.ok(!h.discard.includes(216));
 assert.ok(h.discard.includes(2));
});
test('Boffin can discard a Predator still in hand',()=>{
 const s=start(['Boffin',PREDATOR],{advancedReconDisruption:true},seed(11));
 s.phase='prepare';s.players[0].reconPending=true;
 s.players[0].hand=[2,4,5,7,8];s.players[1].hand=[216,212,212];
 assert.equal(applyRecon(s,0,2,216),true);
 assert.deepEqual(s.players[1].hand,[212,212]);
 assert.deepEqual(s.players[1].discard,[216]);
});
test('AI does not inspect an opponent’s hidden card ranks',()=>{
 const s=start([PREDATOR,'Diamonds'],{},seed(11));
 s.players[0].hand=new Proxy(Array(5),{get(a,k){if(k==='length')return a.length;throw Error('hidden hand read')}});
 assert.ok(s.players[1].hand.includes(cardAgainstAsymmetricDeck(s,1,'overpowered')));
});
test('all solo opponents finish; earlier pairings retain exact results',()=>{
 const config={advancedReconDisruption:true,secondChance:true,smallStraight:true,infiltration:true,phasedRounds:true};
 for(const f of all)for(let n=1;n<=22;n++){
  const outcome=simulate([PREDATOR,f],['adaptive','adaptive'],seed(n),config);
  assert.equal(outcome.phase,'end');
  assert.ok(outcome.log.every(r=>r.cards[0].length===2));
  const profile=blank();
  assert.ok(settle(profile,outcome,f===ALIEN?'alien':'veteran','playtest').eligible);
  assert.equal(profile.history[0].faction,PREDATOR);
  const matchup=[f,all[(n+1)%5]];
  if(f!==PREDATOR)assert.deepEqual(simulate(matchup,['adaptive','adaptive'],seed(n),config),old.simulate(matchup,['adaptive','adaptive'],seed(n),config));
 }
});
