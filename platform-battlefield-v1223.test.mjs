import {test} from 'node:test';
import assert from 'node:assert/strict';
import {platformLayout,engagementSummary,mergeEngagements,pressedEdges} from './platform-battlefield-v1223.mjs';
test('adaptive layout distinguishes phone, tablet, desktop and controller handheld',()=>{
 assert.equal(platformLayout({width:390,height:844,touch:true}),'compact');
 assert.equal(platformLayout({width:844,height:390,touch:true}),'compact');
 assert.equal(platformLayout({width:768,height:1024,touch:true}),'tablet');
 assert.equal(platformLayout({width:1024,height:768,touch:true}),'tablet');
 assert.equal(platformLayout({width:1024,height:650,touch:true}),'tablet');
 assert.equal(platformLayout({width:1180,height:760,touch:true}),'tablet');
 assert.equal(platformLayout({width:1366,height:900,touch:true,tablet:true,gamepad:true}),'tablet');
 assert.equal(platformLayout({width:1600,height:900}),'desktop');
 assert.equal(platformLayout({width:1280,height:800}),'desktop');
 assert.equal(platformLayout({width:1280,height:800,gamepad:true}),'handheld');
 assert.equal(platformLayout({width:1920,height:1080,gamepad:true}),'desktop');
});
test('score summaries are perspective aware, Warp-aware, and reject missing or secret data',()=>{
 const r={round:2,scores:[22,26],damage:[4,0],hiddenHand:[2,3]};
 assert.deepEqual(engagementSummary(r),{round:2,own:22,enemy:26,outcome:'LOSS',ownDamage:4,enemyDamage:0});
 assert.equal(engagementSummary(r,1,0).outcome,'WIN');
 assert.equal(engagementSummary({...r,warp:true}).outcome,'WIN');
 assert.equal(engagementSummary({round:1,scores:[4]}),null);
 assert.equal(engagementSummary({round:1,scores:{a:20,b:20}},'a','b').outcome,'DRAW');
});
test('history merges only observed result rounds without duplicating or fabricating missing rounds',()=>{
 const a={round:1,scores:[27,22]},b={round:3,scores:[12,16]};
 const h=mergeEngagements([], [a,b]);assert.deepEqual(h.map(x=>x.round),[1,3]);assert.deepEqual(mergeEngagements(h,[b,a]),h);
});
test('controller only fires rising edges (hold does not repeat)',()=>{
 assert.deepEqual(pressedEdges([false,true,false],[true,true,false]),[true,false,false]);
 assert.deepEqual(pressedEdges([true,false],[false,true]),[false,true]);
});
