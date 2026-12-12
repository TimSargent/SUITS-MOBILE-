import assert from 'node:assert/strict';
import {test} from 'node:test';
import {SHARE_THE_WEALTH,beginShareTheWealth,settleShareTheWealth} from './share-the-wealth.mjs';
const actor={id:'a',cp:30}, target={id:'b',hand:[2,3,4,5,6],deck:[7,8,9,10,11,12,13,14],played:[]};
const context={entitled:true,round:3};
const play=(p,ranks)=>({...p,played:ranks,hand:p.hand.filter(r=>!ranks.includes(r))});
test('draw five, spend 15 CP, mark single use',()=>{
 const x=beginShareTheWealth(actor,target,context);
 assert.equal(SHARE_THE_WEALTH.maxDraw,5);assert.equal(x.actor.cp,15);assert.equal(x.actor.shareTheWealthUsed,true);
 assert.equal(x.target.hand.length,10);assert.equal(x.target.deck.length,3);
 assert.equal(actor.cp,30);assert.equal(target.hand.length,5);
});
test('five discards even when strongest forced draws are deployed',()=>{
 const x=beginShareTheWealth(actor,target,context);
 const y=settleShareTheWealth(play(x.target,[12,13,14]),3);
 assert.deepEqual(y.removed,[11,10,2,3,4]);assert.equal(y.target.hand.length,2);
 assert.deepEqual(y.target.played,[12,13,14]);assert.equal(y.target.removed.length,5);
 assert.equal(settleShareTheWealth(y.target,3).removed.length,0);
});
test('available deck bounds draw and discard',()=>{
 const x=beginShareTheWealth(actor,{...target,deck:[13,14]},context);
 const y=settleShareTheWealth(play(x.target,[13,14,6]),3);
 assert.equal(x.target.hand.length,7);assert.equal(y.removed.length,2);assert.equal(y.target.hand.length,2);
});
test('short hand never creates negative cards',()=>{
 const x=beginShareTheWealth(actor,{...target,hand:[2],deck:[10,11,12,13,14]},context);
 const y=settleShareTheWealth(play(x.target,[12,13,14]),3);
 assert.equal(y.removed.length,3);assert.equal(y.target.hand.length,0);
});
test('reject unearned, insufficient CP, duplicate use, self-target, empty deck, stacked effect, and late use',()=>{
 assert.throws(()=>beginShareTheWealth(actor,target,{round:3}));
 assert.throws(()=>beginShareTheWealth({...actor,cp:14},target,context));
 assert.throws(()=>beginShareTheWealth(actor,{...target,id:'a'},context));
 assert.throws(()=>beginShareTheWealth(actor,{...target,deck:[]},context));
 const x=beginShareTheWealth(actor,target,context);
 assert.throws(()=>beginShareTheWealth(x.actor,target,{...context,round:4}));
 assert.throws(()=>beginShareTheWealth(actor,x.target,context));
 assert.throws(()=>beginShareTheWealth(actor,{...target,played:[9]},context));
});
test('cannot settle in wrong engagement',()=>{
 const x=beginShareTheWealth(actor,target,context);
 assert.equal(settleShareTheWealth(x.target,2).removed.length,0);
 assert.equal(settleShareTheWealth(x.target,3).removed.length,5);
});
