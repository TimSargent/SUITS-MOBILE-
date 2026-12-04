import test from 'node:test';
import assert from 'node:assert/strict';
import {start,buy,next,applyRecon,nextRecon,ready,play,botRecon,canResolveRecon,refundRecon,canUseSecondChance,resolveSecondChance} from './engine-v1040.mjs';
import {SECOND_CHANCE_MATCHES,secondChanceProgress} from './hand-disruption-v1040.mjs';
const rng=()=>.4;
function setup(cfg={},factions=['Boffin','Verd']){
 const s=start(factions,{advancedReconDisruption:true,phasedRounds:true,...cfg},rng);
 s.phase='shop';s.round=3;s.players.forEach(p=>p.cp=15);
 assert.equal(buy(s,0,'advanced'),true);
 assert.equal(s.players[0].cp,5);
 assert.equal(buy(s,0,'advanced'),false);
 if(factions[1]==='Boffin')assert.ok(buy(s,1,'advanced'));
 assert.ok(next(s,rng));
 s.players[0].hand=[2,3,4,5,6];s.players[1].hand=[2,8,9,10,14];
 return s;
}
test('Boffin pays 10 CP and both confirmed discards come before play',()=>{
 const s=setup({secondChance:true});
 assert.equal(nextRecon(s),0);
 assert.equal(ready(s,rng),false);
 assert.equal(applyRecon(s,0,3,14),true);
 assert.equal(s.players[0].hand.length,4);
 assert.equal(s.players[1].hand.length,4);
 assert.equal(ready(s,rng),false);
 assert.equal(canUseSecondChance(s,1),true);
 assert.ok(resolveSecondChance(s,1,true));
 assert.deepEqual(s.players[1].hand,[14,8,9,10]);
 assert.ok(ready(s,rng));
 assert.deepEqual(new Set(s.players[0].revealed),new Set(s.players[1].hand));
 while(s.phase==='play')assert.ok(play(s,s.turn,s.players[s.turn].hand[0],rng));
 assert.equal(s.result.recon[0].recovered,true);
});
test('players who have not earned the counter cannot spend a 2 even when holding it',()=>{
 const s=setup();
 assert.ok(applyRecon(s,0,3,14));
 assert.equal(canUseSecondChance(s,1),false);
 assert.equal(resolveSecondChance(s,1,true),false);
 assert.ok(resolveSecondChance(s,1,false));
 assert.ok(ready(s,rng));
});
test('mirror recon runs in lead order and preserves three cards for each player',()=>{
 const s=setup({secondChance:true},['Boffin','Boffin']);
 s.leader=1;s.turn=1;
 assert.equal(nextRecon(s),1);
 assert.ok(botRecon(s,1));
 assert.ok(resolveSecondChance(s,0,false));
 assert.equal(nextRecon(s),0);
 assert.ok(applyRecon(s,0,s.players[0].hand[0],s.players[1].hand[0]));
 assert.ok(resolveSecondChance(s,1,false));
 assert.deepEqual(s.players.map(p=>p.hand.length),[3,3]);
 assert.ok(ready(s,rng));
});
test('refund when hand size makes discards impossible; baseline matches retain old intel',()=>{
 const s=setup();
 s.players[1].hand=[2,8,9];
 assert.equal(canResolveRecon(s,0),false);
 assert.ok(refundRecon(s,0));
 assert.equal(s.players[0].cp,15);
 assert.ok(ready(s,rng));
 const old=setup({advancedReconDisruption:false});
 assert.equal(nextRecon(old),null);
 assert.ok(ready(old,rng));
 assert.equal(old.players[0].revealed.length,old.players[1].hand.length);
});
test('the account-wide unlock accepts wins, losses and draws in Career only',()=>{
 const p={history:[{mode:'career',outcome:'win'},{mode:'career',outcome:'loss'},{mode:'competitive',outcome:'win'}]};
 assert.equal(secondChanceProgress(p),2);
 p.history.push({mode:'career',outcome:'draw'});
 assert.equal(secondChanceProgress(p),SECOND_CHANCE_MATCHES);
 assert.equal(secondChanceProgress({secondChanceProgress:3,history:[]}),SECOND_CHANCE_MATCHES);
});
