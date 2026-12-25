import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBasicTraining,trainContinue,trainPlay,trainEnemy,canTrainPlay,guidedRank,trainingCoach} from './basic-training-v1220.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
function finishFirst(){
 const t=createBasicTraining(),s=t.state;
 assert.equal(trainPlay(t,3),false);
 assert.equal(trainContinue(t),true);assert.equal(trainContinue(t),true);
 for(const [i,r] of [3,10,14].entries()){
  assert.equal(guidedRank(t),r);assert.equal(trainPlay(t,2),false);
  assert.equal(trainPlay(t,r),true);assert.equal(trainPlay(t,r),false);
  assert.equal(trainEnemy(t),[7,9,6][i]);
 }
 assert.equal(t.stage,'result');assert.deepEqual(s.result.scores,[27,23]);assert.deepEqual(s.result.damage,[0,4]);assert.deepEqual(s.players.map(p=>p.life),[15,11]);
 return t;
}
test('two introductory steps, real three-deployment engagement, score and HP',()=>{
 const t=finishFirst();assert.match(trainingCoach(t).copy,/24 card points \+ 3 faction bonus/);assert.match(trainingCoach(t).copy,/4 HP lost by opponent/);
 assert.deepEqual(t.state.players.map(p=>p.cp),[0,0]);assert.equal(trainContinue(t),true);assert.equal(t.stage,'refill');assert.deepEqual(t.state.players[0].hand,[2,11,13,5,4]);assert.equal(t.state.players[0].discard.length,3);
 assert.equal(canTrainPlay(t,2),false);assert.equal(trainContinue(t),true);assert.equal(t.state.leader,1);assert.equal(trainEnemy(t),10);
});
test('all possible independent second engagement sequences complete safely with no CP',()=>{
 let runs=0;
 for(const a of [2,11,13,5,4])for(const b of [2,11,13,5,4])for(const c of [2,11,13,5,4]){
  if(new Set([a,b,c]).size!==3)continue;
  const t=finishFirst();trainContinue(t);trainContinue(t);trainEnemy(t);
  for(const r of [a,b,c]){assert.equal(canTrainPlay(t,r),true);assert.equal(trainPlay(t,r),true);trainEnemy(t)}
  assert.equal(t.state.phase,'end');assert.equal(t.stage,'result');assert.deepEqual(t.state.players.map(p=>p.cp),[0,0]);assert.equal(trainContinue(t),true);assert.equal(t.stage,'done');assert.match(trainingCoach(t).title,/complete/i);assert.equal(trainContinue(t),false);runs++;
 }assert.equal(runs,60);
});
test('tutorial is replayable from Academy and shares live board, HUD, card and flight renderer',()=>{
 const home=read('accounts-v070.html'),academy=read('academy-v080.html');
 assert.match(academy,/accounts-v070\.html\?v=1228&amp;tutorial=basics/);
 assert.doesNotMatch(academy,/function setup\(\)\{lessonClock/);
 assert.match(home,/body=combatTable\(a,b,/);
 assert.match(home,/paintBattle\(\$\('game'\),top\+combatTable\(a,b,/);
 assert.match(home,/if\(canTrainPlay\(basicTraining,r\)\)deployAnimated\(r,source\)/);
 assert.match(home,/if\(basicTrainingRequested\)\{startBasicTraining\(\);window\.suitsLaunchReady\(\)\}else\{/);
 assert.match(home,/function roundPlay\(i,r,swap=false,handIndex\)\{if\(basicTraining\)/);
 assert.match(home,/function tickSoloClock\(\)\{if\(basicTraining\)return/);
 assert.match(home,/if\(basicTraining\)\{handleBasicTraining\(action,source\);return;/);
});
