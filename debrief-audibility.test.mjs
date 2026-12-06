import test from 'node:test';
import assert from 'node:assert/strict';
import {debriefCue,installCardEffects} from './card-sfx-v1073.mjs';

test('a primed iPhone media element covers a debrief when its Web Audio clock stalls',async()=>{
 const events=new Map(), timers=[], heard=[];
 const win={navigator:{userAgent:'iPhone'},addEventListener(){},setTimeout(fn){timers.push(fn);}};
 const doc={hidden:false,addEventListener(kind,fn){events.set(kind,fn);}};
 win.Audio=class{
  getAttribute(){return this.src;}
  pause(){}
  play(){if(!this.muted)heard.push(this.src);return Promise.resolve();}
 };
 let graph;
 win.AudioContext=class{
  constructor(){graph=this;}
  currentTime=0;
  state='running';
  destination={};
  decodeAudioData(x){return Promise.resolve(x);}
  createBufferSource(){return {connect(){},disconnect(){},start(){},stop(){this.onended();}};}
 };
 win.fetch=async src=>({ok:true,arrayBuffer:async()=>src});
 const fx=installCardEffects({win,doc});
 events.get('click')({isTrusted:true,target:{closest:()=>true}});
 const wait=()=>new Promise(resolve=>setImmediate(resolve));
 await wait();
 fx.begin('Diamonds','Boffin',{hasDebrief:true});
 fx.debrief(1);
 await wait();
 assert.equal(timers.length,1);
 timers.shift()();
 assert.deepEqual(heard,[debriefCue]);
 fx.dismissDebrief();
 fx.debrief(2);
 await wait();
 graph.currentTime=.13;
 timers.shift()();
 assert.deepEqual(heard,[debriefCue],'do not double play when Web Audio advances');
 fx.dismissDebrief();
 fx.debrief(3);
 await wait();
 fx.dismissDebrief();
 timers.shift()();
 assert.deepEqual(heard,[debriefCue],'do not play late after Continue');
});
