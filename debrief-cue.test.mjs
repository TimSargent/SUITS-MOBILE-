import test from 'node:test';
import assert from 'node:assert/strict';
import {ALIEN} from './engine-v1051.mjs';
import {debriefCue,installCardEffects} from './card-sfx-v1069.mjs';

test('debrief cue is faction-independent, once per round, and cancels on dismissal',async()=>{
  const win=new EventTarget(),doc=new EventTarget(),events=[];
  win.navigator={};
  win.AudioContext=class {
    state='running';
    destination={};
    decodeAudioData(url){return Promise.resolve(url);}
    createBufferSource(){return {connect(){},disconnect(){},start(){events.push(['start',this.buffer]);},stop(){events.push(['stop',this.buffer]);this.onended();}};}
  };
  win.fetch=async url=>({ok:true,arrayBuffer:async()=>url});
  let muted=false;
  const effects=installCardEffects({win,doc,storage:{getItem:()=>muted?'off':null}});
  const wait=()=>new Promise(resolve=>setImmediate(resolve));
  effects.begin(ALIEN,'Verd',{hasDebrief:true});
  effects.debrief(1);
  effects.debrief(1);
  await wait();
  effects.dismissDebrief();
  effects.debrief(2);
  effects.dismissDebrief();
  await wait();
  muted=true;
  effects.debrief(3);
  await wait();
  assert.deepEqual(events,[['start',debriefCue],['stop',debriefCue]]);
});
