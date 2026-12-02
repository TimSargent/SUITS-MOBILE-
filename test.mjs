import assert from 'node:assert/strict';
import * as m from './engine-v031.mjs';
let seed=9837;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
assert.equal(m.bonus('Diamonds',[3,8,13],[5,7,12]),3);
assert.equal(m.bonus('Verd',[3,8,13],[5,7,12]),2);
assert.equal(m.bonus('Boffin',[14,12,4],[5,7,12]),2);
assert.equal(m.bonus('Afton Down',[4,11,14],[14,4,12]),3);
function invariant(s){for(const p of s.players){assert.equal(p.hand.length+p.deck.length+p.discard.length+p.played.length,13);assert.equal(new Set([...p.hand,...p.deck,...p.discard,...p.played]).size,13);assert.ok(p.life>=0&&p.life<=25&&p.cp>=0)}}
for(const f of m.factions)for(const x of m.shopFor(f)){let s=m.start([f,'Verd'],{},rng);while(s.phase==='play')m.play(s,s.turn,s.players[s.turn].hand[0]);s.players[0].cp=20;assert.ok(m.buy(s,0,x.id));assert.equal(m.buy(s,0,x.id),false);m.next(s,rng);m.botPrepare(s,0,rng);m.ready(s,rng);while(s.phase==='play')m.play(s,s.turn,m.botCard(s,s.turn));invariant(s)}
let n=0,counts={};for(const f of m.factions)for(const g of m.factions)for(const a of ['adaptive','investor','defender','aggressor'])for(const b of ['adaptive','investor','defender','aggressor'])for(let j=0;j<20;j++){let s=m.simulate([f,g],[a,b],rng);assert.equal(s.phase,'end');assert.ok(s.round<=5);invariant(s);let k=f+' / '+a;counts[k]??={games:0,wins:0,draws:0};counts[k].games++;counts[k].wins+=Number(s.winner===0);counts[k].draws+=Number(s.winner===-1);n++}
console.table(counts);console.log('20 ability smoke checks and '+n+' exploratory matches passed.');