import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedAudioContext} from './shared-audio-v1064.mjs';

test('the music and sound effects can reuse exactly one AudioContext per page',()=>{
  let created=0;
  class Context { constructor(){created++} }
  const a={AudioContext:Context}, b={webkitAudioContext:Context};
  assert.equal(sharedAudioContext(a),sharedAudioContext(a));
  assert.equal(created,1);
  assert.notEqual(sharedAudioContext(a),sharedAudioContext(b));
  assert.equal(created,2);
  assert.equal(sharedAudioContext({}),null);
});
