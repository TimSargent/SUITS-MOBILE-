import test from 'node:test';
import assert from 'node:assert/strict';
import {start,buy,next,ready,play,chooseSabotageDiscard,undyingRootsOptions,chooseUndyingRoots,botUndyingRoots,beginCommand} from './suits-core.mjs';
const rng=()=>.42;
function match(sabotage=false){
 const s=start(['Verd','Boffin'],{life:100,rounds:5,phasedRounds:true,undyingRootsAccess:[true,false]},rng);
 s.phase='shop';s.round=3;s.players[0].cp=15;
 Object.assign(s.players[0],{hand:[4,7,13,5,6],discard:[2,14,3],deck:[8,9,10,11,12]});
 assert.ok(buy(s,0,'undying-roots'));assert.ok(next(s,rng));assert.equal(s.players[0].cp,5);
 if(sabotage)s.players[1].sabotageArmed=true;
 assert.ok(ready(s,rng));
 for(let i=0;i<6;i++){const t=s.turn,p=s.players[t];assert.ok(play(s,t,t===0?[4,7,13][p.played.length]:p.hand[0],rng));}
 return s;
}
test('restore exact sabotaged slot before scoring',()=>{
 const s=match(true),p=s.players[0];
 assert.equal(s.sabotagePending.target,0);assert.equal(undyingRootsOptions(s),null);
 assert.ok(chooseSabotageDiscard(s,0,0));assert.equal(undyingRootsOptions(s).restore,true);
 assert.equal(chooseUndyingRoots(s,0,1,14),false);assert.ok(chooseUndyingRoots(s,0,0,14));
 assert.deepEqual(p.played,[14,7,13]);assert.deepEqual(p.removed,[2]);assert.ok(p.discard.includes(4));assert.ok(!p.discard.includes(14));
 assert.equal(s.result.undyingRoots[0].restored,true);assert.equal(chooseUndyingRoots(s,0,0,3),false);
 assert.ok(beginCommand(s));assert.ok(next(s,rng));assert.ok(![...p.hand,...p.deck,...p.discard].includes(2));
});
test('replace an existing slot without sabotage; no extra deployment',()=>{
 const s=match(),p=s.players[0];assert.equal(undyingRootsOptions(s).restore,false);
 assert.equal(play(s,0,p.hand[0]),false);assert.equal(chooseUndyingRoots(s,0,0,2),false);
 assert.ok(chooseUndyingRoots(s,0,0,14));assert.deepEqual(p.played,[14,7,13]);assert.equal(s.result.undyingRoots[0].replaced,4);
});
test('timeout resolves and passing preserves the discarded 2',()=>{
 const s=match();assert.ok(botUndyingRoots(s));assert.notEqual(s.phase,'play');
 const t=match();assert.ok(chooseUndyingRoots(t,0,null,null));assert.ok(t.players[0].discard.includes(2));assert.notEqual(t.phase,'play');
});
test('only enabled Verd can purchase; no 2 means no purchase',()=>{
 const s=start(['Verd','Boffin'],{undyingRootsAccess:[true,false]},rng);s.phase='shop';s.players[0].cp=20;s.players[1].cp=20;
 assert.equal(buy(s,0,'undying-roots'),false);s.players[0].discard=[2];s.cfg.undyingRootsAccess=[false,false];assert.equal(buy(s,0,'undying-roots'),false);assert.equal(buy(s,1,'undying-roots'),false);
});
