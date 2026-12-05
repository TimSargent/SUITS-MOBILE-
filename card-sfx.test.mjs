import test from 'node:test';
import assert from 'node:assert/strict';
import {deploymentCue} from './card-sfx-v1064.mjs';
import {ALIEN, DRONE, DEMON, QUEEN} from './engine-v1051.mjs';

test('only Alien Demons and Drones map to their distinct deployment cues',()=>{
  assert.match(deploymentCue(ALIEN,DRONE),/drone-deploy/);
  assert.match(deploymentCue(ALIEN,DEMON),/demon-deploy/);
  for (const rank of [QUEEN,2,6,8]) assert.equal(deploymentCue(ALIEN,rank),null);
  assert.equal(deploymentCue('Diamonds',DRONE),null);
  assert.equal(deploymentCue('Afton Down',DEMON),null);
});
