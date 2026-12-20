import test from 'node:test';import assert from 'node:assert/strict';import {mimicCardEffect,mimicOverlay,mimicEventsFor,mimicNotice} from './mimic-feedback-v1124.mjs';import {startOnline,onlineView} from './pvp-core-adapter-v1115.mjs';
test('waiting copy, completed copy and exchange source and target',()=>{const s={phase:'play',round:2,players:[{played:[304,308],pendingCopies:[0],fieldValues:[null,11]},{played:[14],fieldValues:[8]}],mimicEvents:[{type:'exchange',side:0,slot:1,enemySlot:0,value:11}]};assert.equal(mimicCardEffect(s,0,0).kind,'pending');assert.equal(mimicCardEffect(s,0,1).label,'EXCHANGED');assert.equal(mimicCardEffect(s,1,0).value,8);s.players[0].fieldValues[0]=10;s.mimicEvents.push({type:'copy',side:0,slot:0,value:10});assert.equal(mimicCardEffect(s,0,0).label,'COPIED');assert.match(mimicOverlay('<button class="card " disabled></button>',s,0,0),/COPIED · <strong>10/);assert.match(mimicNotice(s.mimicEvents,1),/Enemy 8 exchanged/);});
test('no stale round notices or false values for normal cards',()=>{const s={phase:'play',round:2,players:[{played:[2]}],result:{round:1,mimicEvents:[{type:'copy',side:0,slot:0,value:10}]}};assert.deepEqual(mimicEventsFor(s),[]);assert.equal(mimicCardEffect(s,0,0),null);});
test('shared view includes only deployed Mimic events and pending slots, not enemy hand',()=>{const s=startOnline(['Mimics','Boffin'],{},()=>.42,1000);s.players[0].played=[304];s.players[0].pendingCopies=[0];s.mimicEvents=[{type:'copy',side:0,slot:0,value:10}];const v=onlineView(s,1);assert.deepEqual(v.players[0].pendingCopies,[0]);assert.equal(v.mimicEvents[0].value,10);assert.equal(v.players[0].hand,undefined);});

test('server field values equal to displayed rank are not effects, including face cards and naturally grown Crystalline',()=>{
 const s={phase:'play',round:3,players:[{played:[2,10,11,12,13,14,471,482],fieldValues:[2,10,10,10,10,11,9,12]},{played:[106],swarmActive:true,fieldValues:[7]}]};
 for(let i=0;i<s.players[0].played.length;i++)assert.equal(mimicCardEffect(s,0,i),null);
 assert.equal(mimicCardEffect(s,1,0),null);
 s.players[0].fieldValues[3]=5;
 assert.equal(mimicCardEffect(s,0,3).label,'ALTERED');
});
