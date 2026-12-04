import test from 'node:test';
import assert from 'node:assert/strict';
import {discardPair} from './hand-disruption-v1040.mjs';
const make=(hand,revealed=[])=>({hand:[...hand],discard:[],revealed:[...revealed],deck:[12,13]});
test('discard exactly one from each hand, no immediate replacements or ownership transfer',()=>{
 const a=make([2,4,6,8,10],[3,7,11,14]), b=make([3,5,7,11,14],[2,4,6]);
 assert.equal(discardPair(a,b,2,14),true);
 assert.deepEqual(a.hand,[4,6,8,10]);
 assert.deepEqual(a.discard,[2]);
 assert.deepEqual(a.deck,[12,13]);
 assert.deepEqual(a.revealed,[3,7,11]);
 assert.deepEqual(b.hand,[3,5,7,11]);
 assert.deepEqual(b.discard,[14]);
 assert.deepEqual(b.deck,[12,13]);
 assert.deepEqual(b.revealed,[4,6]);
});
test('invalid card or too few remaining slots leaves both players unchanged',()=>{
 const a=make([2,3,4,5]), b=make([6,7,8]);
 const before=structuredClone([a,b]);
 assert.equal(discardPair(a,b,3,9),false);
 assert.equal(discardPair(a,b,3,6),false);
 assert.deepEqual([a,b],before);
 const c=make([6,7,8,9,10]);
 assert.equal(discardPair(a,c,3,6,[3,5]),false);
 assert.deepEqual(c.hand,[6,7,8,9,10]);
});
test('identical alien ranks remove just one copy, including from shown cards',()=>{
 const a=make([2,4,6,8,10],[106,106,108]);
 const b=make([106,106,108,108,103]);
 assert.ok(discardPair(a,b,4,106));
 assert.deepEqual(b.hand,[106,108,108,103]);
 assert.deepEqual(b.discard,[106]);
 assert.deepEqual(a.revealed,[106,108]);
});
import {discardWithRecovery,canRecoverDiscard,respondToDiscard} from './hand-disruption-v1040.mjs';
const phase=(own,opponent)=>({phase:'prepare',players:[make(own),make(opponent)]});
test('only the target can trade their 2 to retrieve the exact discarded card once',()=>{
  const s=phase([2,3,4,5,6],[2,8,9,10,14]);
  assert.ok(discardWithRecovery(s,0,3,14));
  assert.equal(canRecoverDiscard(s,0),false);
  assert.equal(respondToDiscard(s,0,true),false);
  assert.equal(canRecoverDiscard(s,1),true);
  assert.ok(respondToDiscard(s,1,true));
  assert.deepEqual(s.players[1].hand,[14,8,9,10]);
  assert.deepEqual(s.players[1].discard,[2]);
  assert.deepEqual(s.players[0].discard,[3]);
  assert.equal(respondToDiscard(s,1,true),false);
});
test('targeting the 2 denies the recovery, and a plain own-hand discard never opens it',()=>{
  const s=phase([2,3,4,5,6],[2,8,9,10,14]);
  assert.ok(discardWithRecovery(s,0,3,2));
  assert.equal(canRecoverDiscard(s,1),false);
  assert.equal(respondToDiscard(s,1,true),false);
  assert.ok(respondToDiscard(s,1,false));
  assert.equal(canRecoverDiscard(s,0),false);
});
test('declining preserves the 2 and leaves the original discard in place',()=>{
  const s=phase([2,3,4,5,6],[2,8,9,10,14]);
  assert.ok(discardWithRecovery(s,0,3,14));
  assert.ok(respondToDiscard(s,1,false));
  assert.deepEqual(s.players[1].hand,[2,8,9,10]);
  assert.deepEqual(s.players[1].discard,[14]);
});

