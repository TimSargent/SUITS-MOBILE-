import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ALIEN,DRONE,DEMON,QUEEN,start,play,buy,next,ready,shopFor,deploymentLimit,canFullOffensive,simulate} from './engine-v1042.mjs';
import {humanCardAgainstAlien,soloRandomPool} from './alien-player-v1042.mjs';
import {blank,settle} from './progression-v1027.mjs';

const seed=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);

test('player hive earns and uses both extra deployments without a CP shop',()=>{
 const s=start([ALIEN,'Verd'],{life:40,playerAlienTier:'scout'},seed(27));
 const [you,enemy]=s.players;
 you.hand=[DRONE,DRONE,DRONE,DEMON,QUEEN];
 you.deck=[DEMON];
 enemy.hand=[2,4,7,9,12];
 s.turn=s.leader=0;
 for(const [i,r] of [[0,DRONE],[1,2],[0,DRONE],[1,4],[0,DRONE],[1,7],[0,QUEEN]]){
  assert.equal(play(s,i,r),true);
 }
 assert.equal(s.turn,0);
 assert.equal(deploymentLimit(you),5);
 assert.equal(play(s,0,DEMON),true);
 assert.equal(s.phase,'shop');
 assert.equal(s.result.scores[0],29);
 assert.equal(you.cp,0);
 assert.deepEqual(shopFor(ALIEN),[]);
 assert.equal(canFullOffensive(s,0),false);
 assert.equal(buy(s,0,'shield'),false);
 assert.equal(next(s,seed(80)),true);
 assert.equal(ready(s),true);
 assert.equal(deploymentLimit(you),3);
});

test('opponent difficulty leaves the player hive unchanged; Random has no mirrors',()=>{
 const s=start([ALIEN,ALIEN],{playerAlienTier:'scout',alienTier:'extinction'},seed(1));
 assert.deepEqual(s.players.map(p=>p.alienTier),['scout','extinction']);
 assert.ok(!soloRandomPool(ALIEN).includes(ALIEN));
 assert.ok(soloRandomPool('Diamonds').includes(ALIEN));
});

test('human AI chooses legal cards without observing the alien hand contents',()=>{
 const s=start([ALIEN,'Diamonds'],{},seed(2));
 s.players[0].hand=new Proxy(Array(5),{get(a,k){if(k==='length')return a.length;throw Error('The contents of the enemy hand are hidden');}});
 for(const style of ['recruit','veteran','commander','legendary','overpowered']){
  assert.ok(s.players[1].hand.includes(humanCardAgainstAlien(s,1,style)));
 }
});

test('all solo opponents can finish and log the player faction for progression',()=>{
 for(const enemy of ['Diamonds','Verd','Afton Down','Boffin',ALIEN])for(let n=1;n<=30;n++){
  const s=simulate([ALIEN,enemy],['adaptive','adaptive'],seed(n),
   {playerAlienTier:'scout',alienTier:enemy===ALIEN?'swarm':'scout',phasedRounds:true,smallStraight:true,advancedReconDisruption:true,secondChance:true});
  assert.equal(s.phase,'end');
  const profile=blank();
  assert.equal(settle(profile,s,enemy===ALIEN?'alien':'veteran','match').eligible,true);
  assert.equal(profile.history[0].faction,ALIEN);
  assert.equal(profile.history[0].opponent,enemy);
  assert.ok(profile.factions[ALIEN].xp>0);
 }
});
