import test from 'node:test';import assert from 'node:assert/strict';import * as solo from './engine-v1109.mjs';import * as pvp from './supabase/functions/suits-pvp/engine.mjs';
for(const [name,e] of [['solo',solo],['online',pvp]])for(const leader of [0,1])for(const counter of [false,true])test(name+' leader '+leader+' counter '+counter+' with saved CP',()=>{
const rng=()=>.42;const s=e.start([e.ALIEN,'Afton Down'],{life:100,aftonAbilities:true,aftonStraight:true,playerAlienTier:'swarm',alienTier:'swarm'},rng);
s.round=3;s.leader=s.turn=leader;const [p,o]=s.players;p.hand=[e.DRONE,e.DRONE,e.DRONE,e.DRONE,e.DEMON];p.cp=14;p.ability=null;o.hand=[4,6,12,8,9];o.ability=counter?'countermeasure':null;
for(let n=0;s.phase==='play'&&n<12;n++){const i=s.turn;assert.ok(e.play(s,i,i===0?e.DRONE:s.players[i].hand[0],rng));}
assert.ok(s.result);assert.equal(s.result.cards[0].length,counter?3:4);assert.equal(s.result.details[0].base,counter?18:24);assert.deepEqual(s.result.extraPlayTriggers[0],counter?[]:['drone']);assert.equal((s.result.aftonEvents||[]).filter(x=>x.effect==='drone').length,counter?1:0);
});
