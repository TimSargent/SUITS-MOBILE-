import assert from 'node:assert/strict';
import test from 'node:test';
import {createPullMotion,pullOffset} from './pull-motion-v1018.mjs';
import {pullOffset as oldOffset} from './pull-motion-v1016.mjs';

function fixture(){
 const props=new Map(),pending=new Map(),surface={
  dataset:{},
  style:{setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k)}
 };
 let id=0,reduced=false;
 const move=createPullMotion(surface,{
  reducedMotion:()=>reduced,
  schedule:callback=>{pending.set(++id,callback);return id},
  cancel:token=>pending.delete(token)
 });
 return {surface,props,pending,move,reduce:()=>reduced=true};
}

test('pull translation tracks downward with increasing resistance and a firm cap',()=>{
 assert.equal(pullOffset(-1),0);
 assert.ok(pullOffset(.4)<pullOffset(.8));
 assert.ok(pullOffset(.8)-pullOffset(.4)<pullOffset(.4));
 assert.equal(pullOffset(10),pullOffset(1.3));
});

test('the menu travels farther without overshooting the finger, including at the existing trigger',()=>{
 for(let i=1;i<=13;i++)assert.ok(pullOffset(i/10)<=Math.round(96*i/10));
 assert.deepEqual([oldOffset(1),pullOffset(1),oldOffset(1.3),pullOffset(1.3)],[63,86,73,108]);
});

test('the full surface tracks, returns to its origin, then drops its temporary style',()=>{
 const {surface,props,pending,move}=fixture();
 move(.8);
 assert.equal(surface.dataset.pullMotion,'tracking');
 assert.equal(props.get('--pull-motion-y'),pullOffset(.8)+'px');
 move(0);
 assert.equal(surface.dataset.pullMotion,'returning');
 assert.equal(props.get('--pull-motion-y'),'0px');
 assert.equal(pending.size,1);
 pending.values().next().value();
 assert.equal(surface.dataset.pullMotion,undefined);
 assert.equal(props.has('--pull-motion-y'),false);
});

test('a new pull cancels an unfinished return, and reduced motion avoids translation',()=>{
 const {surface,props,pending,move,reduce}=fixture();
 move(.8);
 move(0);
 move(.4);
 assert.equal(pending.size,0);
 assert.equal(surface.dataset.pullMotion,'tracking');
 reduce();
 move(1);
 assert.equal(surface.dataset.pullMotion,undefined);
 assert.equal(props.has('--pull-motion-y'),false);
});
