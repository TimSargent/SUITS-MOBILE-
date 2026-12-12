import assert from 'node:assert/strict';
import {test} from 'node:test';
import {beginShareTheWealth,settleShareTheWealth} from './share-the-wealth.mjs';
const actor={id:'a',cp:15}, target={id:'b',hand:[2,3,4,5,6],deck:[7,8,9,10,11,12,13,14],played:[]};
const context={entitled:true,round:3};
test('spend 15 CP, draw available cards without duplicates, permanently remove unused forced draws',()=>{
 const x=beginShareTheWealth(actor,target,context);
 assert.equal(x.actor.cp,0);assert.equal(x.target.hand.length,13);assert.equal(x.target.deck.length,0);
 const played=[12,13,14],after={...x.target,played,hand:x.target.hand.filter(r=>!played.includes(r))};
 const y=settleShareTheWealth(after,3);
 assert.deepEqual(y.removed,[7,8,9,10,11]);assert.equal(y.target.hand.length,5);assert.equal(y.target.played.length,3);
 assert.equal(settleShareTheWealth(y.target,3).removed.length,0);
 assert.equal(actor.cp,15);assert.equal(target.hand.length,5);
});
test('no referral, insufficient CP, self-target, empty deck and stacked effect are rejected',()=>{
 assert.throws(()=>beginShareTheWealth(actor,target,{round:3}));
 assert.throws(()=>beginShareTheWealth({...actor,cp:14},target,context));
 assert.throws(()=>beginShareTheWealth(actor,{...target,id:'a'},context));
 assert.throws(()=>beginShareTheWealth(actor,{...target,deck:[]},context));
 const x=beginShareTheWealth(actor,target,context);
 assert.throws(()=>beginShareTheWealth(actor,x.target,context));
});
