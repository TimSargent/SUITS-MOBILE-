import test from 'node:test';import assert from 'node:assert/strict';import {createPhaseClock,lowestLegal,PHASE_SECONDS,formatCountdown} from './phase-clock-v1090.mjs';
test('all phase durations',()=>{let t=100;const c=createPhaseClock(()=>t);for(const [phase,n] of Object.entries(PHASE_SECONDS)){c.sync(phase,phase);assert.equal(c.seconds(),n);t+=n*1000;assert.equal(c.expired(),true);}});
test('render does not reset shared deadline, colors and missed strikes',()=>{let t=0;const c=createPhaseClock(()=>t);c.sync('round1:combat','combat');t=50000;c.sync('round1:combat','combat');assert.equal(c.seconds(),10);assert.equal(c.level(),'amber');t=55000;assert.equal(c.level(),'red');t=60000;assert.equal(c.consume(),1);c.sync('round2:combat','combat');assert.equal(c.seconds(),60);c.activity();assert.equal(c.misses(),0);});
test('auto card respects ability restrictions',()=>assert.equal(lowestLegal([2,4,10],x=>x!==2,x=>x),4));
test('background wall time counts',()=>{let t=0;const c=createPhaseClock(()=>t);c.sync('x','prepare');t=90000;assert.equal(c.expired(),true);});

test('same phase can rearm after an automatic sub-action',()=>{let t=0;const c=createPhaseClock(()=>t);c.sync('prepare','prepare');t=20000;c.consume();c.sync('prepare','prepare');assert.equal(c.seconds(),20);assert.equal(c.misses(),1);});

test('one minute is displayed as 01:00, not 00:60',()=>{assert.equal(formatCountdown(60),'01:00');assert.equal(formatCountdown(59),'00:59');assert.equal(formatCountdown(0),'00:00');});

test('resolve has no active deadline',()=>{const c=createPhaseClock(()=>1000);c.sync('resolve','resolve');assert.equal(c.active(),false);assert.equal(c.expired(),false);});
