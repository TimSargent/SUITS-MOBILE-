import test from 'node:test';
import assert from 'node:assert/strict';
import {start,buy,next,ready,play,value,beginCommand,deployVerdDiscard,verdDiscardOptions,isVerdArtifact,chooseSabotageDiscard} from './suits-core.mjs';
const rng=()=>.42;
function scenario(id){
 const s=start(['Verd','Boffin'],{life:100,rounds:5,phasedRounds:true,verdDiscardAccess:[true,false]},rng);
 s.phase='shop';s.round=4;s.players[0].cp=25;
 for(const p of s.players)Object.assign(p,{hand:[4,7,13,5,6],discard:[2,14,3],deck:[8,9,10,11,12]});
 assert.ok(buy(s,0,id));assert.ok(next(s,rng));assert.ok(ready(s,rng));
 if(s.turn===1)assert.ok(play(s,1,s.players[1].hand[0],rng));
 return s;
}
function complete(s){let n=0;while(s.phase==='play'&&!s.sabotagePending){assert.ok(++n<=10);assert.ok(play(s,s.turn,s.players[s.turn].hand[0],rng))}}
test('Parasitic Roots borrows a deployment and returns it once to its owner',()=>{
 const s=scenario('parasitic-roots'),[p,o]=s.players;
 assert.equal(p.cp,21);assert.ok(verdDiscardOptions(s,0).includes(14));assert.ok(deployVerdDiscard(s,0,14));assert.equal(value(p.played[0]),11);
 assert.equal(p.hand.length,5);assert.equal(o.discard.includes(14),false);complete(s);assert.equal(o.discard.filter(r=>r===14).length,1);
 assert.ok(beginCommand(s));assert.ok(next(s,rng));assert.equal([...p.hand,...p.deck,...p.discard].some(isVerdArtifact),false);
});
test('Symbiosis consumes two different cards permanently for one deployment',()=>{
 const s=scenario('symbiosis'),p=s.players[0];assert.equal(p.cp,20);
 assert.equal(deployVerdDiscard(s,0,14,14),false);assert.ok(deployVerdDiscard(s,0,14,3));assert.equal(value(p.played[0]),14);
 assert.deepEqual(p.removed,[14,3]);complete(s);assert.equal(s.result.cards[0].length,3);
 assert.ok(beginCommand(s));assert.ok(next(s,rng));assert.equal([...p.hand,...p.deck,...p.discard].some(r=>r===14||r===3||isVerdArtifact(r)),false);
});
test('Mass Extinction consumes discard pile and applies direct damage even after ordinary defeat',()=>{
 const s=scenario('mass-extinction');assert.equal(s.players[0].cp,10);complete(s);
 assert.equal(s.result.massExtinction[0].damage,3);assert.deepEqual(s.players[0].removed,[2,14,3]);assert.equal(s.players[0].discard.length,0);
 const ordinary=Math.max(0,s.result.scores[0]-s.result.scores[1]-s.result.blocked[1]);
 assert.equal(s.result.damage[1],ordinary+3);
});
test('Sabotaging a borrowed card returns it only once',()=>{
 const s=scenario('parasitic-roots');s.players[1].sabotageArmed=true;assert.ok(deployVerdDiscard(s,0,14));complete(s);
 assert.equal(s.sabotagePending.target,0);assert.ok(chooseSabotageDiscard(s,0,0));assert.equal(s.players[1].discard.filter(r=>r===14).length,1);
});
test('New discard abilities are gated off for other modes and factions',()=>{
 const s=start(['Verd','Boffin'],{},rng);s.phase='shop';s.players.forEach(p=>p.cp=30);
 for(const id of ['parasitic-roots','symbiosis','mass-extinction']){assert.equal(buy(s,0,id),false);assert.equal(buy(s,1,id),false)}
});
