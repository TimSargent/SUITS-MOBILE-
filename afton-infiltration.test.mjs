import assert from 'node:assert/strict';
import test from 'node:test';
import {ALIEN,INFILTRATION,infiltrationShop,infiltrationTarget,useInfiltration,start,next,ready,play,buy} from './engine-v1046.mjs';
const seed=()=>.41;
function command(faction){
 const s=start([faction,'Diamonds'],{infiltration:true,phasedRounds:true},seed);
 s.round=3;s.phase='shop';s.leader=s.turn=1;
 s.players[0].cp=10;
 s.players[0].hand=[2,3,4,7,9];s.players[1].hand=[14,8,6,5,4];
 return s;
}
test('only Afton Down has the purchase, even when other factions meet the timing and CP requirements',()=>{
 for(const f of ['Diamonds','Verd','Boffin',ALIEN,'Predator']){
  const s=command(f);
  assert.equal(infiltrationShop(s,0),null,f);
  assert.equal(buy(s,0,INFILTRATION.id),false,f);
  assert.equal(s.players[0].cp,10);
  s.phase='play';s.turn=0;s.lastDeployment={side:1};s.players[1].played=[14];
  s.players[0].ability=INFILTRATION.id;s.players[0].infiltrationReady=true;
  assert.equal(infiltrationTarget(s,0),null);
  assert.equal(useInfiltration(s,0),false);
 }
});
test('Afton Down can still buy for 10 CP and swap a 2 on its reply',()=>{
 const s=command('Afton Down'),p=s.players[0];
 assert.equal(infiltrationShop(s,0).cost,10);
 assert.equal(buy(s,0,INFILTRATION.id),true);
 assert.equal(p.cp,0);
 assert.ok(next(s,seed));assert.ok(ready(s,seed));assert.ok(play(s,1,14));
 assert.deepEqual(infiltrationTarget(s,0),{rank:14,slot:0});
 assert.ok(useInfiltration(s,0));
 assert.deepEqual(p.played,[14]);
 assert.deepEqual(s.players[1].played,[2]);
});
test('Afton Down still needs the timing and gets a refund if no 2 after refill',()=>{
 const s=command('Afton Down'),p=s.players[0];
 s.round=2;assert.match(infiltrationShop(s,0).reason,/Round 3/);
 s.round=3;s.leader=0;assert.match(infiltrationShop(s,0).reason,/Opponent must lead/);
 s.leader=1;p.cp=9;assert.match(infiltrationShop(s,0).reason,/Need 10/);
 p.cp=10;p.hand=[3,4,5,7,9];assert.ok(buy(s,0,INFILTRATION.id));
 assert.ok(next(s,seed));
 assert.equal(p.infiltrationRefunded,true);
 assert.equal(p.cp,10);
});
