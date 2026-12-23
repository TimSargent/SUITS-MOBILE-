import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reactionStory,showActionScene} from './combat-action-v1203.mjs';
const event={side:1,actor:0,kind:'reverse-card',source:'boomerang',rank:8,points:8,targetRank:8,slot:1,before:8,after:0};
test('AI Reverse describes actual CP spend and removal',()=>{
 const x=reactionStory(event,5);
 assert.deepEqual([x.title,x.cpAfter,x.trigger,x.targetLabel,x.targetValue,x.outcome,x.removed],['Enemy Reverse',1,'Boomerang removed their 8','Your 8','8 → 0','Removed · no replacement',true]);
});
test('partial Reverse never claims removal',()=>{
 const x=reactionStory({...event,side:0,before:10,after:2},7);
 assert.equal(x.targetValue,'10 → 2');assert.equal(x.removed,false);assert.equal(x.outcome,'Combat value reduced');assert.equal(x.cpAfter,3);
});
test('direct HP redirects the rounded amount at resolution, not the full card score',()=>{
 const x=reactionStory({...event,kind:'reverse-hp',source:'systems-sabotage',points:11,amount:6},8);
 assert.equal(x.targetValue,'−6');assert.equal(x.targetLabel,'Your HP · up to');assert.match(x.outcome,/Up to 6 direct damage at resolution/);assert.equal(x.sourcePoints,11);
});
test('Ghost is a distinct three-engagement bonus; pass has no action',()=>{
 const x=reactionStory({...event,kind:'ghost',side:0},3);
 assert.equal(x.title,'Your Ghost');assert.equal(x.cpAfter,1);assert.equal(x.targetValue,'+2');assert.equal(x.outcome,'This engagement + next two');
 assert.equal(reactionStory(null,3),null);assert.equal(reactionStory({kind:'pass'},3),null);
});
test('settled Reverse distinguishes actual HP removed from its originally projected damage',()=>{
 const e={...event,kind:'reverse-hp',amount:6,damage:0};
 const zero=reactionStory(e,4);assert.equal(zero.targetValue,'0');assert.match(zero.outcome,/already defeated/);
 const partial=reactionStory({...e,damage:2},4);assert.equal(partial.targetValue,'−2');assert.match(partial.outcome,/2 HP applied of 6 potential/);
});

test('shared notification fades through intermediate opacity in both directions',async()=>{
 const values=[];let removed=false,complete=0;
 const scene={dataset:{},style:{setProperty(name,value){if(name==='opacity')values.push(Number(value))}},remove(){removed=true}};
 const doc={body:{append(){assert.equal(values[0],0)}}};
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 const lifecycle=showActionScene(scene,{document:doc,motion:true,hold:5000,onComplete:()=>complete++});
 try{
  await delay(120);assert.ok(values.at(-1)>0&&values.at(-1)<1);
  await delay(330);assert.equal(values.at(-1),1);
  lifecycle.dismiss();await delay(120);assert.ok(values.at(-1)>0&&values.at(-1)<1);
  await delay(275);assert.equal(values.at(-1),0);assert.equal(removed,true);assert.equal(complete,1);
 }finally{lifecycle.cancel()}
});
