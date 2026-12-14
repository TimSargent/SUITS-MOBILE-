import test from 'node:test';
import assert from 'node:assert/strict';
import {start,buy,next,shopFor} from './engine-v1109.mjs';
function fixture(hand,life=15){
 const s=start(['Afton Down','Diamonds'],{reckoning:true,life:15,phasedRounds:true});
 s.round=3;s.phase='shop';s.players[0].cp=12;s.players[1].hand=[...hand];s.players[1].life=life;s.cfg.hand=hand.length;return s;
}
for(const rank of [3,4,5])test('Reckoning hits rank '+rank,()=>{
 const s=fixture([3,4,5,9,11]);
 assert.equal(buy(s,0,'reckoning',rank),true);
 assert.equal(buy(s,0,'reckoning',rank),false);
 assert.equal(next(s),true);
 assert.equal(s.players[0].cp,6);
 assert.equal(s.players[1].life,15-rank);
 assert.ok(!s.players[1].hand.includes(rank));
 assert.ok(s.players[1].discard.includes(rank));
 assert.equal(s.aftonEvents[0].hit,true);
});
test('Miss costs CP without damage or discard',()=>{
 const s=fixture([6,7,8,9,11]);assert.ok(buy(s,0,'reckoning',5));assert.ok(next(s));
 assert.equal(s.players[0].cp,6);assert.equal(s.players[1].life,15);assert.equal(s.aftonEvents[0].hit,false);assert.deepEqual(s.players[1].hand,[6,7,8,9,11]);
});
test('Restricted ranks, faction, and opt-in',()=>{
 const s=fixture([3,4,5,9,11]);s.players[1].cp=12;
 for(const rank of [2,6,11,14,undefined])assert.equal(buy(s,0,'reckoning',rank),false);
 assert.equal(s.players[0].cp,12);assert.equal(buy(s,1,'reckoning',5),false);
 s.cfg.reckoning=false;assert.equal(buy(s,0,'reckoning',5),false);
 assert.ok(!shopFor('Afton Down',{}).some(a=>a.id==='reckoning'));
});
test('Lethal damage finishes match before combat',()=>{
 const s=fixture([3,4,5,9,11],4);assert.ok(buy(s,0,'reckoning',5));assert.ok(next(s));
 assert.equal(s.phase,'end');assert.equal(s.winner,0);assert.equal(s.players[1].life,0);
});
