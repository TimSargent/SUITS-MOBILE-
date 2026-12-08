import test from 'node:test';import assert from 'node:assert/strict';
import {start,play,buy,next,ready,beginCommand,ALIEN,DRONE,DEMON,QUEEN,SWARM,canDeployRank,breakdown,chooseAlienCard,simulate,shopFor} from './engine-v1092.mjs';
const rng=()=>0.42;
function setup(f=[ALIEN,'Diamonds']){let s=start(f,{life:100},rng);s.players[0].hand=[DRONE,DEMON,DRONE,DRONE,QUEEN];s.players[1].hand=[2,3,4,5,6];s.turn=s.leader=0;return s}
function finish(s){for(let n=0;s.phase==='play'&&n<20;n++){let i=s.turn,p=s.players[i],r=p.hand.find(x=>canDeployRank(p,x));assert.ok(play(s,i,r,rng));}assert.notEqual(s.phase,'play')}
test('only Swarm is available and alien earns CP without changing human mechanics',()=>{const s=setup();assert.deepEqual(shopFor(ALIEN).map(x=>x.cost),[4]);finish(s);assert.equal(s.players[0].cp,5);assert.equal(s.players[1].cp,5);assert.equal(buy(s,0,'synaptic-network'),false);assert.ok(buy(s,0,SWARM));assert.equal(s.players[0].cp,1);});
test('Swarm disallows Demons, scores each Drone as seven and retains bonus slots',()=>{const s=setup(),p=s.players[0];p.ability=SWARM;assert.equal(play(s,0,DEMON,rng),false);assert.notEqual(chooseAlienCard(s,0),DEMON);assert.ok(play(s,0,DRONE,rng));assert.equal(breakdown(p,s.players[1]).base,7);finish(s);assert.equal(s.result.cards[0].includes(DEMON),false);assert.equal(s.result.details[0].base,s.result.cards[0].reduce((n,r)=>n+(r===DRONE?7:3),0));});
test('Swarm refund prevents a stranded hand',()=>{const s=setup();s.phase='prepare';s.players[0].ability=SWARM;s.players[0].hand=[DEMON,DEMON,DEMON,DEMON,DRONE];assert.ok(ready(s,rng));assert.equal(s.players[0].ability,null);assert.equal(s.players[0].cp,4);assert.equal(s.players[0].swarmRefunded,true);});
test('mixed faction simulations do not stall',()=>{for(const f of ['Diamonds','Verd','Afton Down','Boffin',ALIEN])for(let n=0;n<30;n++){const s=simulate([ALIEN,f],['adaptive','adaptive'],Math.random,{life:15,phasedRounds:true,playerAlienTier:'swarm',alienTier:'swarm'});assert.equal(s.phase,'end');}});

import {displayFaction} from './faction-display-v1092.mjs';
import {PREDATOR} from './predator-v1043.mjs';
test('Gladiators display name preserves existing Predator storage key',()=>{assert.equal(PREDATOR,'Predator');assert.equal(displayFaction(PREDATOR),'Gladiators');assert.equal(displayFaction('Verd'),'Verd');});
test('three consecutive Drones trigger exactly one extra deployment',()=>{const s=setup(),p=s.players[0];p.hand=[DRONE,DRONE,DRONE,DRONE,DEMON];for(let n=0;n<6;n++){assert.ok(play(s,s.turn,s.turn===0?DRONE:s.players[1].hand[0],rng));}assert.equal(s.phase,'play');assert.equal(s.turn,0);assert.equal(p.extraPlayTriggers.filter(x=>x==='drone').length,1);assert.ok(play(s,0,DRONE,rng));assert.notEqual(s.phase,'play');assert.equal(s.result.cards[0].length,4);});
