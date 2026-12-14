import test from 'node:test';
import assert from 'node:assert/strict';
import {start,buy,next,shopFor} from './engine-v1109.mjs';
function fixture(hand,life=15){
 const s=start(['Afton Down','Diamonds'],{reckoning:true,life:15,phasedRounds:true});
 s.round=3;s.phase='shop';s.players[0].cp=12;s.players[1].hand=[...hand];s.players[1].life=life;s.cfg.hand=hand.length;return s;
}
for(const rank of [3,4,5])test('Reckoning forces reveal of rank '+rank,()=>{
 const s=fixture([rank,6,7,9,11]);
 assert.equal(buy(s,0,'reckoning'),true);
 assert.equal(buy(s,0,'reckoning'),false);
 assert.equal(next(s),true);
 assert.equal(s.players[0].cp,6);
 assert.equal(s.players[1].life,15-rank);
 assert.ok(!s.players[1].hand.includes(rank));
 assert.ok(s.players[1].discard.includes(rank));
 assert.deepEqual(s.aftonEvents[0],{type:'reckoning',side:0,rank,hit:true,damage:rank});
});
test('Defending AI sacrifices lowest eligible rank only',()=>{
 const s=fixture([5,4,3,9,11]);assert.ok(buy(s,0,'reckoning'));assert.ok(next(s));
 assert.equal(s.players[1].life,12);assert.deepEqual(s.players[1].hand,[5,4,9,11]);assert.equal(s.aftonEvents[0].rank,3);
});
test('Miss only when none eligible, still costs CP',()=>{
 const s=fixture([2,6,8,11,14]);assert.ok(buy(s,0,'reckoning'));assert.ok(next(s));
 assert.equal(s.players[0].cp,6);assert.equal(s.players[1].life,15);assert.deepEqual(s.aftonEvents[0],{type:'reckoning',side:0,hit:false,damage:0});assert.deepEqual(s.players[1].hand,[2,6,8,11,14]);
});
test('Faction, funds and opt-in enforced',()=>{
 const s=fixture([3,4,5,9,11]);s.players[1].cp=12;
 assert.equal(buy(s,1,'reckoning'),false);s.players[0].cp=5;assert.equal(buy(s,0,'reckoning'),false);s.players[0].cp=12;
 s.cfg.reckoning=false;assert.equal(buy(s,0,'reckoning'),false);assert.ok(!shopFor('Afton Down',{}).some(a=>a.id==='reckoning'));
});
test('Lethal damage ends match',()=>{
 const s=fixture([5,6,7,9,11],4);assert.ok(buy(s,0,'reckoning'));assert.ok(next(s));
 assert.equal(s.phase,'end');assert.equal(s.winner,0);assert.equal(s.players[1].life,0);
});
