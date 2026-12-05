import test from 'node:test';
import assert from 'node:assert/strict';
import {installAudioRecovery} from './audio-recovery-v1070.mjs';
import {sharedAudioContext,currentAudioContext,isAppleMobile} from './shared-audio-v1070.mjs';
import {installSoundtrack} from './match-soundtrack-v1070.mjs';

function harness({apple=true,enabled=true}={}) {
 const events=new Map(),queue=new Map();
 const signal=(name,event={})=>{for(const fn of events.get(name)||[])fn(event)};
 let next=0,detached=0,correction=0;
 const doc={hidden:false,addEventListener(type,fn){events.set(type,[...(events.get(type)||[]),fn]);}};
 const win={navigator:{userAgent:apple?'iPhone':'Linux'},addEventListener:doc.addEventListener,
   setTimeout(fn){queue.set(++next,fn);return next;},clearTimeout(id){queue.delete(id);},
   AudioContext:class {state='running';currentTime=0; close(){this.state='closed';return Promise.resolve();}}
 };
 const track={currentTime:12};
 installAudioRecovery({doc,win,enabled:()=>enabled,detachMixer:()=>detached++,sample:()=>({track,time:track.currentTime}),recover:()=>correction++});
 const context=sharedAudioContext(win);
 signal('click',{isTrusted:true});
 function foreground(){doc.hidden=true;signal('visibilitychange');doc.hidden=false;signal('visibilitychange');}
 return {win,doc,context,track,foreground,signal,tick(){const ids=[...queue.keys()];for(const id of ids){const fn=queue.get(id);queue.delete(id);fn?.();}},get detached(){return detached},get correction(){return correction}};
}
test('healthy context and playhead keep the original audio graph after a return',()=>{
 const h=harness();
 h.foreground();
 h.track.currentTime+=.3; h.context.currentTime+=.3; h.tick(); h.tick();
 assert.equal(h.correction,1);
 assert.equal(h.detached,0);
 assert.equal(currentAudioContext(h.win),h.context);
});

test('Apple mobile retires a frozen context that still claims it is running',()=>{
 const h=harness();
 h.foreground();h.tick();h.tick();
 assert.equal(h.detached,1);
 assert.equal(h.context.state,'closed');
 assert.equal(currentAudioContext(h.win),null);
 assert.notEqual(sharedAudioContext(h.win),h.context);
 h.track.currentTime+=.4;h.tick();h.tick();
 assert.equal(h.detached,1);
});
test('an autoplay-blocked foreground still attempts the next normal tap; muting suppresses retries',()=>{
 const h=harness({apple:false});
 h.foreground();h.tick();h.tick();h.tick();
 const attempts=h.correction;
 h.signal('click',{isTrusted:false});
 assert.equal(h.correction,attempts);
 h.signal('click',{isTrusted:true});
 assert.equal(h.correction,attempts+1);
 const quiet=harness({enabled:false});
 quiet.foreground();quiet.tick();quiet.signal('click',{isTrusted:true});
 assert.equal(quiet.correction,0);
 assert.equal(isAppleMobile({navigator:{userAgent:'Safari',platform:'MacIntel',maxTouchPoints:5}}),true);
});

test('native retry keeps the same song and playhead on the same match',()=>{
 const media={paused:true,volume:1,muted:false,currentTime:0,readyState:1,count:0,
  play(){this.paused=false;this.count++;return Promise.resolve();},pause(){this.paused=true;},
  load(){this.currentTime=0;}
 };
 const win={navigator:{userAgent:''},addEventListener(){},clearTimeout(){},cancelAnimationFrame(){},
   requestAnimationFrame(){return 1;},performance:{now:()=>0}};
 const doc={hidden:false,addEventListener(){}};
 const audio=installSoundtrack({battle:media,doc,win,storage:null});
 audio.begin('same-match');
 const src=media.src;
 media.currentTime=37;
 audio.recover({restart:true,reload:true});
 assert.equal(media.currentTime,37);
 assert.equal(media.src,src);
 assert.equal(media.count,2);
});
