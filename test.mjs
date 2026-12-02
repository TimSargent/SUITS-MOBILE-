import assert from 'node:assert/strict';
import {start,play,buy,next,bonus,simulate,factions} from './engine.mjs';
assert.equal(bonus('Diamonds',[3,8,13],[5,7,12]),3);
assert.equal(bonus('Verd',[3,8,13],[5,7,12]),2);
assert.equal(bonus('Boffin',[14,12,4],[5,7,12]),2);
assert.equal(bonus('Afton Down',[4,11,14],[14,4,12]),3);
let seed=12345;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let s=start(['Diamonds','Verd'],{},rng);assert.equal(s.players[0].hand.length,5);assert.equal(play(s,1-s.turn, s.players[1-s.turn].hand[0]),false);
while(s.phase==='play')play(s,s.turn,s.players[s.turn].hand[0]);
assert.equal(s.phase,'shop');assert.equal(s.players[0].cp,5);assert.equal(buy(s,0,'attack'),true);assert.equal(buy(s,0,'recon'),false);next(s,rng);assert.equal(s.players[0].hand.length,5);
let counts={};for(const f of factions)for(const g of factions)for(const a of ['adaptive','investor','defender','aggressor'])for(const b of ['adaptive','investor','defender','aggressor'])for(let n=0;n<20;n++){let s=simulate([f,g],[a,b],rng);assert.equal(s.phase,'end');assert.ok(s.round<=5);for(const p of s.players){assert.equal(p.hand.length+p.deck.length+p.discard.length+p.played.length,13);assert.ok(p.cp>=0&&p.life>=0)}let k=f+' / '+a;counts[k]??={wins:0,draws:0,games:0};counts[k].games++;counts[k].wins+=Number(s.winner===0);counts[k].draws+=Number(s.winner===-1)}
console.table(counts);console.log('Rules checks passed; 5120 exploratory matches.');