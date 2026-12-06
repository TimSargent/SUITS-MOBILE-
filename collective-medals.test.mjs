import assert from 'node:assert/strict';
import test from 'node:test';
import {ALIEN,DRONE,DEMON,QUEEN,INFILTRATION,start,play,next,ready,useInfiltration} from './engine-v1071.mjs';
import {collect,collectiveMedals,awardMedals,medals} from './medals-v1071.mjs';
import {blank,settle,load,save} from './progression-v1027.mjs';

const rng=()=>.17;
function setup(factions,plans,{round=1,rounds=5}={}){
 const s=start(factions,{rounds,infiltration:true,playerAlienTier:'swarm'},rng);
 s.round=round; s.leader=s.turn=0;
 for(let i=0;i<2;i++) s.players[i].hand=[...plans[i]];
 return s;
}
function engage(s,plans,swap=false){
 const queues=plans.map(plan=>[...plan]);
 while(s.phase==='play'){
  const i=s.turn, rank=queues[i].shift();
  assert.notEqual(rank,undefined,'unexpected extra deployment');
  assert.ok(swap&&i===1&&rank===2?useInfiltration(s,1):play(s,i,rank,rng));
 }
 return collectiveMedals(s);
}

test('three Drones trigger one medal; Queen and two Drones do not',()=>{
 const swarm=[[DRONE,DRONE,DRONE,DEMON],[2,3,5]], s=setup([ALIEN,'Diamonds'],swarm);
 assert.deepEqual(engage(s,swarm),['overwhelmingNumbers']);
 assert.deepEqual(s.result.extraPlayTriggers,[['drone'],[]]);
 // This result already settled the bonus, not just three ranks in the hand.
 assert.ok(collect(s,[15,15]).includes('overwhelmingNumbers'));
 const queen=[[QUEEN,DRONE,DRONE,DEMON],[2,3,5]];
 const q=setup([ALIEN,'Diamonds'],queen);
 assert.deepEqual(engage(q,queen),[]);
 assert.deepEqual(q.result.extraPlayTriggers,[['queen'],[]]);
});

test('the Queen and Drone triggers stack without duplicating the drone medal',()=>{
 const plans=[[QUEEN,DRONE,DRONE,DRONE,DRONE],[10,11,12]];
 const s=setup([ALIEN,'Verd'],plans);
 assert.deepEqual(engage(s,plans),['overwhelmingNumbers']);
 assert.deepEqual(s.result.extraPlayTriggers,[['queen','drone'],[]]);
});

test('a swapped Drone belongs to its original deployer for bonus-credit purposes',()=>{
 const plans=[[DRONE,DRONE,DRONE,DEMON],[2,10,11]];
 const s=setup([ALIEN,'Afton Down'],plans,{round:3});
 Object.assign(s.players[1],{ability:INFILTRATION.id,infiltrationReady:true});
 assert.deepEqual(engage(s,plans,true),['overwhelmingNumbers']);
 assert.equal(s.result.cards[0].filter(r=>r===DRONE).length,2);
 assert.deepEqual(s.result.extraPlayTriggers,[['drone'],[]]);
});

test('We Come in Peace saves to the existing medal gallery and history without extra XP',()=>{
 const plans=[[DEMON,DEMON,DRONE],[2,3,5]];
 const s=setup([ALIEN,'Diamonds'],plans);
 s.players[1].life=10;
 assert.deepEqual(engage(s,plans),['weComeInPeace']);
 assert.equal(s.winner,0);
 const p=blank(), reward=settle(p,s,'recruit','match-1'), xp=p.xp;
 awardMedals(p,reward,collectiveMedals(s));
 const storage={setItem(_,v){this.raw=v;},getItem(){return this.raw;}};
 assert.ok(save(p,storage));
 const saved=load(storage);
 assert.equal(saved.medals.weComeInPeace,1);
 assert.equal(saved.history[0].medals.weComeInPeace,1);
 assert.equal(saved.xp,xp);
 assert.equal(medals.weComeInPeace[0],'We Come in Peace');
});

test('Swarm Breaker remembers an enemy trigger from an earlier engagement, but does not award a draw',()=>{
 const first=[[10,11,12],[QUEEN,DRONE,DEMON,DEMON]];
 const s=setup(['Diamonds',ALIEN],first);
 assert.deepEqual(engage(s,first),[]);
 assert.deepEqual(s.result.extraPlayTriggers,[[],['queen']]);
 assert.ok(next(s,rng));
 assert.ok(ready(s,rng));
 const end=[[10,11,14],[DRONE,DEMON,DEMON]];
 s.players.forEach((p,i)=>{p.hand=[...end[i]];});
 s.players[1].life=1;
 assert.deepEqual(engage(s,end),['swarmBreaker']);
 assert.deepEqual(s.result.extraPlayTriggers,[[],[]]);
 s.winner=-1;
 assert.deepEqual(collectiveMedals(s),[]);
});

test('a prior player Queen trigger disqualifies We Come in Peace even after a quiet winning round',()=>{
 const plans=[[QUEEN,DRONE,DRONE,DEMON],[9,11,12]];
 const s=setup([ALIEN,'Diamonds'],plans);
 assert.deepEqual(engage(s,plans),[]);
 assert.ok(next(s,rng));assert.ok(ready(s,rng));
 const end=[[DEMON,DEMON,DRONE],[2,3,5]];
 s.players.forEach((p,i)=>{p.hand=[...end[i]];});
 s.players[1].life=10;
 assert.deepEqual(engage(s,end),[]);
 assert.equal(s.winner,0);
});
