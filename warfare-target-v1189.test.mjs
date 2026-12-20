import test from 'node:test';
import assert from 'node:assert/strict';
import {battlefieldTarget,legalTargetSelection,targetStage} from './warfare-target-v1189.mjs';
const base={clock:{stage:'universal'},players:[{played:[3,4,5]},{played:[7,8,10]}],universalReaction:{kind:'boomerang',enemySlots:[{rank:8,slot:1},{rank:10,slot:2}]}};
test('Boomerang targets exact server-approved opponent slots, never own cards, stale ranks or empty slots',()=>{
 assert.equal(targetStage(base),true);
 assert.deepEqual(battlefieldTarget(base,0,1,1),{action:'universal-enemy:1',selectedSide:'enemy'});
 for(const [side,slot] of [[0,1],[1,0],[1,3]])assert.equal(battlefieldTarget(base,0,side,slot),null);
 assert.equal(battlefieldTarget({...base,players:[base.players[0],{played:[7,9,10]}]},0,1,1),null);
 assert.equal(battlefieldTarget({...base,universalReaction:undefined},0,1,1),null);
 assert.equal(battlefieldTarget({...base,clock:{stage:'combat'}},0,1,1),null);
 assert.deepEqual(legalTargetSelection(base,0,0,1),{own:null,enemy:1,ready:true});
 assert.equal(legalTargetSelection(base,0,null,0).ready,false);
});
test('Annex requires both slots, with correct seat mapping even for second player',()=>{
 const s={...base,players:[base.players[1],base.players[0]],universalReaction:{kind:'annex',slots:[{rank:3,slot:0}],enemySlots:[{rank:10,slot:2}]}};
 assert.equal(battlefieldTarget(s,1,1,0).action,'universal-own:0');
 assert.equal(battlefieldTarget(s,1,0,2).action,'universal-enemy:2');
 assert.equal(legalTargetSelection(s,1,0,null).ready,false);
 assert.deepEqual(legalTargetSelection(s,1,0,2),{own:0,enemy:2,ready:true});
 assert.equal(legalTargetSelection(s,1,1,2).ready,false);
});
test('Sabotage only exposes allowed own sacrifices',()=>{
 const s={...base,clock:{stage:'sabotage'},sacrifice:{slots:[2]}};
 assert.deepEqual(battlefieldTarget(s,0,0,2),{action:'sabotage-discard:2',selectedSide:null});
 assert.equal(battlefieldTarget(s,0,0,1),null);
 assert.equal(battlefieldTarget(s,0,1,2),null);
});
