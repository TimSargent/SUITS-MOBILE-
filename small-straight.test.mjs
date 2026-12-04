import test from 'node:test';
import assert from 'node:assert/strict';
import { ALIEN, QUEEN, DRONE, DEMON, breakdown, isStraight, play, start } from './engine-v1037.mjs';
import { isSmallStraight } from './small-straight-v1037.mjs';
import * as rollout from './engine-rollout-v1037.mjs';

test('only the exact three ranks 2, 3 and 4 count, in any order', () => {
  for (const p of [[2,3,4],[2,4,3],[3,2,4],[3,4,2],[4,2,3],[4,3,2]]) assert.ok(isSmallStraight(p));
  for (const p of [[3,4,5],[4,5,6],[2,3,3],[2,4],[2,3,4,5,6],[QUEEN,DRONE,DEMON],['2',3,4]]) assert.equal(isSmallStraight(p),false);
  assert.ok(isStraight([6,5,4,3,2]));
});

test('counts only actual deployments and adds the configured points separately from faction points', () => {
  const p={faction:'Verd',played:[2,3,4],hand:[]};
  const enemy={faction:'Diamonds',played:[9,8,7]};
  assert.deepEqual(breakdown(p,enemy,{smallStraight:true}),{base:9,faction:2,upgrade:0,smallStraight:10,total:21});
  assert.equal(breakdown(p,enemy).total,11);
  assert.equal(breakdown({...p,hand:[2,3,4],played:[3,4,5]},enemy,{smallStraight:true}).smallStraight,undefined);
  assert.equal(breakdown({...p,faction:ALIEN},enemy,{smallStraight:true}).smallStraight,undefined);
});

test('round resolution adds the configured bonus before calculating damage', () => {
  const s=start(['Verd','Boffin'],{smallStraight:true},()=>.4);
  s.players[0].hand=[2,3,4,12,13];
  s.players[1].hand=[5,6,7,9,10];
  const deployment=[[2,3,4],[7,6,5]];
  while(s.phase==='play') assert.ok(play(s,s.turn,deployment[s.turn].shift()));
  assert.deepEqual(s.result.scores,[21,20]);
  assert.deepEqual(s.result.damage,[0,1]);
});

test('the bot rollout and live scoring agree on the bonus', () => {
  const p={faction:'Verd',played:[2,3,4]}, q={faction:'Boffin',played:[7,6,5]};
  assert.deepEqual(rollout.breakdown(p,q,{smallStraight:true}),breakdown(p,q,{smallStraight:true}));
});
