import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installSoundtrack,matchTracks,trackForMatch} from './match-soundtrack-v1065.mjs';

function harness(off=false) {
  const media=()=>({paused:true,volume:1,muted:false,playCount:0,pause(){this.paused=true},play(){this.paused=false;this.playCount++;return Promise.resolve()}});
  const battle=media(), menuTrack=media(), menu={hidden:false,inert:false}, doc={hidden:false,addEventListener(){}};
  const timers=new Map();let serial=0;
  const win={navigator:{userAgent:''},addEventListener(){},performance:{now:()=>0},
    setTimeout(fn){timers.set(++serial,fn);return serial},clearTimeout(id){timers.delete(id)},
    requestAnimationFrame(){return ++serial},cancelAnimationFrame(){},MutationObserver:class{observe(){}}};
  const sut=installSoundtrack({battle,menuTrack,menu,storage:{getItem:()=>off?'off':null},win,doc});
  return {battle,menu,menuTrack,...sut,settle(){for(const [id,fn] of timers){timers.delete(id);fn()}}};
}

test('match IDs select between all four songs and stay stable within a match',()=>{
  assert.equal(new Set(Array.from({length:250},(_,i)=>trackForMatch(i))).size,matchTracks.length);
  assert.equal(trackForMatch('resume-me'),trackForMatch('resume-me'));
});

test('music crossfades at the boundaries, but never restarts the same match',()=>{
  const h=harness();
  assert.equal(h.menuTrack.paused,false);
  h.menu.hidden=true;
  h.begin('a');
  assert.equal(h.battle.loop,true);
  assert.equal(h.battle.paused,false);
  assert.equal(h.menuTrack.paused,false);
  h.settle();
  assert.equal(h.menuTrack.paused,true);
  const src=h.battle.src;
  h.begin('a');h.sync();
  assert.equal(h.battle.src,src);
  assert.equal(h.battle.playCount,1);
  h.menu.hidden=false;
  h.end();
  assert.equal(h.menuTrack.paused,false);
  assert.equal(h.battle.paused,false);
  h.settle();
  assert.equal(h.battle.paused,true);
});

test('music mute covers both menu and battle',()=>{
  const h=harness(true);
  h.menu.hidden=true;
  h.begin('muted');
  h.settle();
  assert.equal(h.menuTrack.playCount,0);
  assert.equal(h.battle.playCount,0);
});

test('explicit audio recovery replays without changing the active song',()=>{
  const h=harness();
  h.menu.hidden=true;
  h.begin('keep-the-match');
  h.battle.currentTime=18;
  const src=h.battle.src;
  h.recover(true);
  assert.equal(h.battle.currentTime,18);
  assert.equal(h.battle.src,src);
  assert.equal(h.battle.playCount,2);
});
