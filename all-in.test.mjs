import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as prior from './engine-v1043.mjs';
import {ALIEN,DRONE,start,play,useInfiltration,simulate} from './engine-v1044.mjs';
import {activateAllIn,canActivateAllIn,canPlayAllInCard} from './all-in-v1044.mjs';

function seeded(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
function fixture({seats=['Verd','Diamonds'],config={},round=3,hand=[2,3,4,5,12],enemy=[5,6,7]}={}){
 const s=start(seats,{allIn:true,smallStraight:true,...config},seeded(321));
 s.round=round;s.turn=s.leader=0;
 s.players[0].hand=[...hand];
 s.players[1].hand=[...enemy];
 return s;
}
function engage(s,a,b){
 const ranks=[[...a],[...b]];
 let n=0;
 while(s.phase==='play'){
  assert.ok(n++<10);
  const i=s.turn;
  assert.ok(play(s,i,ranks[i].shift()));
 }
}
test('Verd can explicitly activate from round three, only on its turn before a first play with a qualifying hand',()=>{
 for(const f of [fixture({round:2}),fixture({seats:['Diamonds','Verd']}),fixture({config:{allIn:false}}),fixture({hand:[2,3,6,7,9]})]){
  assert.equal(canActivateAllIn(f,0),false);
  assert.equal(activateAllIn(f,0),false);
 }
 const s=fixture();
 s.turn=1;assert.equal(canActivateAllIn(s,0),false);
 s.turn=0;s.players[0].infiltrationReady=true;assert.equal(canActivateAllIn(s,0),false);
 delete s.players[0].infiltrationReady;s.players[0].ability='full-offensive';assert.equal(canActivateAllIn(s,0),false);
 s.players[0].ability=null;
 assert.equal(play(s,0,2),true);
 assert.equal(play(s,1,5),true);
 assert.equal(canActivateAllIn(s,0),false);
});
test('All In limits deployed cards to a valid trio and replaces Small Straight, not Verd’s ascending bonus',()=>{
 const s=fixture();
 assert.ok(activateAllIn(s,0));
 const p=s.players[0];
 assert.equal(canPlayAllInCard(p,12),false);
 assert.equal(play(s,0,12),false);
 assert.ok(play(s,0,2));assert.ok(play(s,1,5));
 assert.ok(play(s,0,4));assert.ok(play(s,1,6));
 assert.equal(play(s,0,5),false); // 2 + 4 + 5 would total 11.
 assert.ok(play(s,0,3));assert.ok(play(s,1,7));
 assert.deepEqual(s.result.details[0],{base:9,faction:1,upgrade:0,allIn:15,total:25});
 const normal=fixture();
 engage(normal,[2,3,4],[5,6,7]);
 assert.equal(normal.result.details[0].smallStraight,10);
 assert.equal(normal.result.allIn,undefined);
});
test('exact lethal makes All In win normally',()=>{
 const s=fixture();s.players[1].life=9;
 assert.ok(activateAllIn(s,0));
 engage(s,[2,3,5],[5,6,7]);
 assert.deepEqual(s.result.scores,[27,18]);
 assert.deepEqual(s.result.life,[15,0]);
 assert.equal(s.winner,0);
 assert.deepEqual(s.result.allIn,{active:[true,false],failed:[false,false],forfeitHp:[0,0]});
});
test('if a shield lets the enemy survive, winning the round still loses the match',()=>{
 const s=fixture();s.players[1].life=9;s.players[1].ability='shield';
 assert.ok(activateAllIn(s,0));
 engage(s,[2,3,5],[5,6,7]);
 assert.deepEqual(s.result.scores,[27,18]);
 assert.deepEqual(s.result.life,[0,3]);
 assert.deepEqual(s.result.damage,[0,6]);
 assert.deepEqual(s.result.allIn,{active:[true,false],failed:[true,false],forfeitHp:[15,0]});
 assert.equal(s.phase,'end');
 assert.equal(s.winner,1);
});
test('a qualifying attack works against the asymmetric deck',()=>{
 const s=fixture({seats:['Verd',ALIEN],enemy:[DRONE,DRONE,DRONE,DRONE]});s.players[1].life=3;
 assert.ok(activateAllIn(s,0));
 engage(s,[2,3,5],[DRONE,DRONE,DRONE,DRONE]);
 assert.deepEqual(s.result.scores,[27,24]);
 assert.equal(s.winner,0);
});
test('enemy swaps do not invalidate the original eligible placements',()=>{
 const s=fixture({config:{infiltration:true},enemy:[2,6,7]});s.players[1].life=6;
 s.players[1].ability='infiltration';s.players[1].infiltrationReady=true;
 assert.ok(activateAllIn(s,0));assert.ok(play(s,0,5));
 assert.ok(useInfiltration(s,1));
 assert.ok(play(s,0,2));assert.ok(play(s,1,6));
 assert.ok(play(s,0,3));assert.ok(play(s,1,7));
 assert.deepEqual(s.result.cards[0],[2,2,3]);
 assert.equal(s.result.details[0].allIn,15);
 assert.equal(s.result.allIn.failed[0],true);
});
test('solo games without activation score exactly as before',()=>{
 const cfg={allIn:true,smallStraight:true};
 for(const pair of [['Verd','Diamonds'],['Boffin','Verd'],['Verd',ALIEN],['Predator','Verd']])for(let i=1;i<=15;i++){
  assert.deepEqual(simulate(pair,['adaptive','adaptive'],seeded(i),cfg),prior.simulate(pair,['adaptive','adaptive'],seeded(i),cfg));
 }
});
