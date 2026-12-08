import test from 'node:test';
import assert from 'node:assert/strict';
import {start,play,next,ready} from './supabase/functions/suits-pvp/engine.mjs';
import {startClock,advanceClock,afterAction,clockStatus,due,LIMITS} from './supabase/functions/suits-pvp/pvp-clock-v1087.mjs';
const rng=()=>0.42;
const setup=()=>{const s=start(['Diamonds','Verd'],{life:100},rng);s.choices=[false,false];s.prepared=[false,false];startClock(s,1000);return s;};
const expire=s=>advanceClock(s,Date.parse(s.clock.deadline),rng);
const manual=s=>{const i=s.turn,p=s.phase;assert.ok(play(s,i,s.players[i].hand[0],rng));if(s.phase==='shop')s.choices=[false,false];afterAction(s,p,'play',i,Date.parse(s.clock.deadline)-1);};
test('shared sixty-second deadline survives manual cards and resolves all remaining cards at zero',()=>{const s=setup();assert.equal(Date.parse(s.clock.deadline),61000);const d=s.clock.deadline;manual(s);manual(s);assert.equal(s.clock.deadline,d);assert.equal(advanceClock(s,60999,rng),false);const blocker=s.turn;assert.ok(expire(s));assert.equal(s.players.reduce((n,p)=>n+p.played.length,0),6);assert.equal(s.clock.misses[blocker],1);assert.equal(s.clock.misses[1-blocker],0);assert.equal(s.clock.stage,'command');});
test('third consecutive missed combat deadline forfeits without another card or extra timer',()=>{const s=setup();const inactive=s.turn;s.clock.misses[inactive]=2;expire(s);assert.equal(s.phase,'end');assert.equal(s.endReason,'inactivity');assert.equal(s.winner,1-inactive);assert.equal(clockStatus(s),'finished');});
test('manual action resets only the acting player counter',()=>{const s=setup();const i=s.turn;s.clock.misses=[2,2];manual(s);assert.equal(s.clock.misses[i],0);assert.equal(s.clock.misses[1-i],2);});
test('combat moves straight to command then automatic draw and prepare',()=>{const s=setup();for(let n=0;n<6;n++)manual(s);assert.equal(s.clock.stage,'command');assert.equal(clockStatus(s),'active');assert.equal(LIMITS.resolve,undefined);expire(s);assert.equal(s.phase,'prepare');assert.equal(s.round,2);assert.equal(s.clock.stage,'prepare');expire(s);assert.equal(s.phase,'play');assert.equal(s.clock.stage,'combat');assert.deepEqual(s.clock.misses,[2,2]);});
test('simultaneous third misses finish as a draw',()=>{const s=setup();for(let n=0;n<6;n++)manual(s);s.clock.misses=[2,2];expire(s);assert.equal(s.winner,-1);assert.equal(s.endReason,'inactivity');});
test('final deployment finishes match immediately without a resolve deadline',()=>{const s=setup();s.cfg.rounds=1;for(let n=0;n<6;n++)manual(s);assert.equal(s.phase,'end');assert.equal(s.clock.stage,'end');assert.equal(s.clock.deadline,null);assert.equal(clockStatus(s),'finished');});

test('multiple rounds each get a new sixty-second clock',()=>{const s=setup();for(let n=0;n<6;n++)manual(s);expire(s);expire(s);assert.equal(s.round,2);assert.equal(s.clock.stage,'combat');assert.equal(LIMITS.combat,60);});

test('legacy resolve deadlines still transition normally',()=>{const s=setup();for(let n=0;n<6;n++)manual(s);s.clock.stage='resolve';s.clock.deadline=new Date(1000).toISOString();expire(s);assert.equal(s.clock.stage,'command');});
