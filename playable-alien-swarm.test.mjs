import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ALIEN, DRONE, DEMON, QUEEN, start, breakdown, deploymentLimit, value, standardRules} from './suits-core.mjs';

test('solo enables existing Swarm synergy for the player without raising enemy Scout',()=>{
  const html=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8');
  assert.match(html,/start\(\[playerFaction,opponent\],\{\.\.\.standardRules\(\)/);
  const tier=standardRules().playerAlienTier;
  assert.equal(tier,'swarm');
  const s=start([ALIEN,ALIEN],{playerAlienTier:tier,alienTier:'scout'});
  const [player,enemy]=s.players;
  assert.equal(player.hand.length,5);
  assert.equal(enemy.alienTier,'scout');
  assert.deepEqual([DRONE,DEMON,QUEEN].map(value),[6,8,3]);
  for (const p of [player,enemy]) p.played=[DRONE,DRONE,DRONE];
  assert.equal(deploymentLimit(player),4);
  assert.equal(deploymentLimit(enemy),4);
  assert.equal(breakdown(player,enemy,s.cfg).total,20);
  assert.equal(breakdown(enemy,player,s.cfg).total,18);
  player.played=[DRONE,DRONE,DEMON,DEMON,QUEEN];
  assert.equal(breakdown(player,enemy,s.cfg).alien.synergy,2);
});

test('double-Demon and early Queen-and-Drone hands earn score before the swarm ceiling',()=>{
  const s=start([ALIEN,'Boffin'],{playerAlienTier:'swarm'});
  const [p,e]=s.players;
  p.played=[DEMON,DEMON,DRONE];
  assert.equal(breakdown(p,e,s.cfg).total,24);
  p.played=[QUEEN,DRONE,DEMON];
  assert.equal(breakdown(p,e,s.cfg).total,18);
});
