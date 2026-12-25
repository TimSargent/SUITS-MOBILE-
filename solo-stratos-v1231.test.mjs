import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as e from './suits-core.mjs';
import * as old from './solo-stratos-v1230.mjs';
import * as current from './solo-stratos-v1231.mjs';
import {simulateSolo} from './scripts/simulate-solo-xp.mjs';
import {DECK_FACTIONS} from './deck-loadouts-v1156.mjs';

const fixture=(f='Boffin',tier='scout')=>e.start(['Verd',f],{...e.standardRules(),universal:true,alienTier:tier},()=>0.4);
const seeded=()=>{let n=1234;return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)};

test('Veteran can make a nearby legal mistake, not a wildly bad move',()=>{
  const s=fixture();s.players[1].hand=[2,5,8,9,10];
  const snapshot=structuredClone(s);
  assert.equal(current.veteranAlternative(s,10,()=>0),8);
  assert.equal(current.veteranAlternative(s,10,()=>0.99),10);
  assert.deepEqual(s,snapshot);
  s.players[1].universalBlocked=[8,9];
  assert.equal(current.veteranAlternative(s,10,()=>0),10);
});

test('Veteran respects Warp World and dedicated higher alien challenge tiers',()=>{
  const s=fixture();s.players[1].hand=[2,3,5,10,14];s.players[0].ability='warp-world';
  assert.equal(current.veteranAlternative(s,2,()=>0),3);
  const a=fixture(e.ALIEN,'scout');a.players[1].hand=[e.DRONE,e.DEMON,e.QUEEN];
  assert.equal(current.veteranAlternative(a,e.DEMON,()=>0),e.DRONE);
  for(const tier of ['swarm','invasion','extinction']){
    a.players[1].alienTier=tier;
    assert.equal(current.veteranAlternative(a,e.DEMON,()=>0),e.DEMON);
  }
});

test('Recruit and OP exactly retain prior card choices and RNG consumption; command and XP gates unchanged',()=>{
  for(const style of ['recruit','overpowered'])for(const f of ['Boffin','Crystalline',e.ALIEN]){
    const s=fixture(f);s.round=5;
    const a=seeded(),b=seeded();
    assert.equal(current.soloCard(s,style,a),old.soloCard(s,style,b));
    assert.equal(a(),b());
  }
  for(const name of ['soloArsenal','soloDifficulty','soloOffensive','chooseSoloCommand'])
    assert.equal(current[name],old[name]);
});

test('Veteran selection is wired into current solo browser and supports each mode and faction',()=>{
  const html=readFileSync('accounts-v070.html','utf8');
  assert.match(html,/from '\.\/solo-stratos-v1231\.mjs'/);
  assert.match(html,/r=soloCard\(s,style\)/);
  for(const mode of ['career','competitive','practice'])for(const [i,faction] of DECK_FACTIONS.entries()){
    const opponent=DECK_FACTIONS[(i+1)%6];
    const game=simulateSolo({mode,faction,opponent,style:'veteran',xp:[0,500,1000,2000,5000,10000][i],seed:14381+i});
    assert.ok([0,1,-1].includes(game.winner));
  }
});
