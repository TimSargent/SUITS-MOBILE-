import test from 'node:test';
import assert from 'node:assert/strict';
import {warfareRecap,tablesRecaps,QUICK,splitRecap,mountWarComms,PLAYER_CHAT_ENABLED} from './war-comms-v1.mjs';
test('Warfare recap uses settled score, damage and HP',()=>{
 const m={id:'m1',state:{phase:'resolve',result:{round:2,scores:[25,20],damage:[0,5],life:[15,10]},players:[{life:15},{life:10}]}};
 assert.deepEqual(warfareRecap(m,['Josh','Andrew']),[{key:'m1:2',body:'R2 · Josh wins 25–20 · Andrew −5 HP | HP: Josh 15 · Andrew 10'}]);
 m.state.phase='play';assert.deepEqual(warfareRecap(m,['Josh','Andrew']),[]);
 m.state.phase='end';m.state.endReason='forfeit';assert.deepEqual(warfareRecap(m,['Josh','Andrew']),[]);
});
test('Tables never reads secret targets; summarizes only revealed history',()=>{
 const seats=[{player:'a',name:'Josh'},{player:'b',name:'Andrew'}];
 const m={id:'table1',targets:{a:'b'},history:[]};
 assert.deepEqual(tablesRecaps(m,seats),[]);
 m.history.push({round:1,damage:{a:0,b:10},players:[{id:'a',life:15},{id:'b',life:5}]});
 assert.deepEqual(tablesRecaps(m,seats),[{key:'table1:1',body:'R1 · Andrew −10 HP | HP: Josh 15 · Andrew 5'}]);
});
test('Quick chat is fixed and unique',()=>{assert.equal(QUICK.length,6);assert.equal(new Set(QUICK).size,6)});

test('STRATOS separates compact round text from remaining HP',()=>{assert.deepEqual(splitRecap('R2 · Andrew −7 HP | HP: Tim 15 · Andrew 8'),['R2 · Andrew −7 HP','HP: Tim 15 · Andrew 8']);assert.deepEqual(splitRecap('No damage'),['No damage',null]);});

test('Player communications are disabled even when a caller requests them',()=>{
 assert.equal(PLAYER_CHAT_ENABLED,false);
 const api=()=>{throw Error('No network calls allowed')};
 for(const mode of ['warfare','tables']){
  assert.doesNotThrow(()=>mountWarComms({api,mode,enabled:true}).set({scope:'test'}));
  assert.doesNotThrow(()=>mountWarComms({api,mode}).set({scope:'test'}));
 }
});
