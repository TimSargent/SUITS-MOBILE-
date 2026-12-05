import assert from 'node:assert/strict';
import test from 'node:test';
import {earnedSignature} from './signature-combos-v1045.mjs';
import {start,play,buy,beginCommand,next,ready,useInfiltration} from './engine-v1045.mjs';
const seed=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
function fixture(faction,enabled=true){
 const s=start([faction,'Diamonds'],{signatureCombos:enabled,phasedRounds:true,infiltration:true},seed(3));
 s.turn=s.leader=0;
 return s;
}
function engage(s, own, enemy){
 const hand=[own,enemy];
 s.players.forEach((p,i)=>p.hand=[...hand[i],9,13]);
 for(let i=0;i<6;i++){const side=s.turn;assert.equal(play(s,side,hand[side][Math.floor(i/2)]),true)}
}
test('signature ranks, order, length, and faction have to match exactly',()=>{
 assert.equal(earnedSignature('Verd',[3,5,7]).id,'spore-bloom');
 assert.equal(earnedSignature('Boffin',[6,4,2]).id,'countdown-protocol');
 for(const [f,hand] of [['Verd',[7,5,3]],['Verd',[3,5,7,8]],['Verd',[6,4,2]],['Boffin',[2,4,6]],['Diamonds',[6,4,2]],['Boffin',[6,4]]]){
  assert.equal(earnedSignature(f,hand),null);
 }
});
test('Spore Bloom gives exactly one extra draw in the next round and leaves score intact',()=>{
 const s=fixture('Verd');
 engage(s,[3,5,7],[7,8,9]);
 assert.equal(s.result.scores[0],17);
 assert.equal(s.result.details[0].signature.nextDraw,1);
 assert.equal(s.players[0].hand.length,2);
 assert.equal(beginCommand(s),true);
 assert.equal(next(s,seed(98)),true);
 assert.equal(s.players[0].hand.length,6);
 assert.equal(s.players[1].hand.length,5);
 assert.equal(s.players[0].signatureRanks,undefined);
 assert.equal(ready(s),true);
 s.players.forEach(p=>p.life=15);
 engage(s,[3,7,5],[7,8,9]);
 assert.equal(s.result.details[0].signature,undefined);
 assert.equal(beginCommand(s),true);
 assert.equal(next(s,seed(101)),true);
 assert.equal(s.players[0].hand.length,5);
});
test('Spore Bloom stacks with Rapid Growth without spending extra CP',()=>{
 const s=fixture('Verd');
 engage(s,[3,5,7],[7,8,9]);
 assert.equal(s.players[0].cp,5);
 assert.equal(beginCommand(s),true);
 assert.equal(buy(s,0,'growth'),true);
 assert.equal(next(s,seed(99)),true);
 assert.equal(s.players[0].hand.length,7);
 assert.equal(s.players[0].cp,1);
});
test('Countdown Protocol blocks up to three only in its own round',()=>{
 const s=fixture('Boffin');
 engage(s,[6,4,2],[8,7,6]);
 assert.equal(s.result.details[0].signature.shield,3);
 assert.deepEqual(s.result.rawDamage,[7,0]);
 assert.deepEqual(s.result.blocked,[3,0]);
 assert.deepEqual(s.result.damage,[4,0]);
 assert.equal(s.players[0].life,11);
 assert.equal(beginCommand(s),true);
 assert.equal(next(s,seed(99)),true);
 assert.equal(ready(s),true);
 engage(s,[6,2,4],[8,7,6]);
 assert.equal(s.result.details[0].signature,undefined);
 assert.equal(s.result.blocked[0],0);
});
test('flag-off games preserve old results',()=>{
 const s=fixture('Boffin',false);
 engage(s,[6,4,2],[8,7,6]);
 assert.equal(s.result.details[0].signature,undefined);
 assert.equal(s.result.damage[0],7);
 assert.equal(s.players[0].signatureRanks,undefined);
});
test('a swap changes the score slots but does not change the actual deployment sequence',()=>{
 const s=fixture('Boffin');s.round=3;
 const [p,h]=s.players;p.hand=[6,4,2,9,13];h.hand=[2,7,8,9,13];
 h.ability='infiltration';h.infiltrationReady=true;
 assert.ok(play(s,0,6));assert.ok(useInfiltration(s,1));
 assert.ok(play(s,0,4));assert.ok(play(s,1,7));assert.ok(play(s,0,2));assert.ok(play(s,1,8));
 assert.deepEqual(s.result.cards[0],[2,4,2]);
 assert.equal(s.result.details[0].signature.id,'countdown-protocol');
 assert.equal(s.result.blocked[0],3);
});
