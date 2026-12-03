import test from 'node:test';
import assert from 'node:assert/strict';
import {start, play, rawDamage} from './engine-v1012.mjs';

function engage(left, right, shield = null) {
  const state = start(['Verd', 'Verd'], {}, () => 0);
  assert.deepEqual(state.players.map(p => p.life), [15, 15]);
  state.players[0].hand = [...left];
  state.players[1].hand = [...right];
  state.players[0].ability = shield;
  for (let i = 0; i < 3; i++) {
    assert.ok(play(state, 0, left[i]));
    assert.ok(play(state, 1, right[i]));
  }
  return state.result;
}

test('a four-point margin deals four damage to the losing side', () => {
  const round = engage([2, 5, 8], [3, 6, 10]);
  assert.deepEqual(round.scores, [17, 21]);
  assert.deepEqual(round.rawDamage, [4, 0]);
  assert.deepEqual(round.damage, [4, 0]);
  assert.deepEqual(round.life, [11, 15]);
  assert.equal(rawDamage(-4), 0);
});

test('shields reduce one-for-one damage but never below zero', () => {
  const round = engage([2, 5, 8], [3, 6, 10], 'shield');
  assert.deepEqual(round.blocked, [3, 0]);
  assert.deepEqual(round.damage, [1, 0]);
  assert.deepEqual(engage([2, 5, 8], [3, 6, 10], 'iron').damage, [0, 0]);
});

test('ties deal zero damage and a one-point loss costs one HP', () => {
  assert.deepEqual(engage([2, 5, 8], [2, 5, 8]).damage, [0, 0]);
  assert.deepEqual(engage([2, 5, 8], [3, 5, 8]).damage, [1, 0]);
});
