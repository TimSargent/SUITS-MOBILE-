import test from 'node:test';
import assert from 'node:assert/strict';
import {start,shareTheWealthShop,buy,next,ready,play,beginCommand} from './suits-core.mjs';
const rng=()=>.42;
function match(access=true,factions=['Diamonds','Verd']){
 const s=start(factions,{life:100,rounds:5,phasedRounds:true,shareTheWealthAccess:[access,false]},rng);
 s.phase='shop';s.round=4;s.players[0].cp=30;s.players[1].cp=30;return s;
}
test('referral reward works through normal command, prepare, deployment and resolution',()=>{
 const s=match();assert.equal(shareTheWealthShop(s,0).cost,15);
 assert.equal(buy(s,0,'share-the-wealth'),true);assert.equal(next(s,rng),true);
 assert.equal(s.players[0].cp,15);assert.equal(s.players[0].shareTheWealthUsed,true);
 assert.equal(s.players[1].hand.length,10);assert.equal(ready(s,rng),true);
 let moves=0;while(s.phase==='play'){assert.ok(++moves<=6);const p=s.players[s.turn];assert.ok(play(s,s.turn,p.hand[0],rng))}
 assert.equal(s.result.shareTheWealth[0].removed,5);assert.equal(s.players[1].hand.length,2);
 assert.equal(beginCommand(s),true);assert.equal(buy(s,0,'share-the-wealth'),false);
 assert.equal(next(s,rng),true);const p=s.players[1];
 assert.ok(!p.removed.some(r=>[...p.hand,...p.deck,...p.discard].includes(r)));
});
test('reward cannot be bought by unentitled player, AI or special factions',()=>{
 assert.equal(buy(match(false),0,'share-the-wealth'),false);
 assert.equal(buy(match(),1,'share-the-wealth'),false);
 assert.equal(buy(match(true,['Diamonds','Alien Collective']),0,'share-the-wealth'),false);
});
test('full discard or empty draw pile refunds without consuming once-per-match use',()=>{
 const s=match();s.players[1].deck=[];
 assert.equal(buy(s,0,'share-the-wealth'),true);assert.equal(next(s,rng),true);
 assert.equal(s.players[0].cp,30);assert.equal(s.players[0].shareTheWealthUsed,undefined);
 assert.equal(s.players[0].shareTheWealthRefunded,true);
});
