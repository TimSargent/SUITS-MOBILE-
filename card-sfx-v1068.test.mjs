import test from 'node:test';
import assert from 'node:assert/strict';
import {ALIEN, DEMON, DRONE, QUEEN} from './engine-v1051.mjs';
import {addedPlacements,deploymentCue,installCardEffects,playCue,shuffleCue} from './card-sfx-v1068.mjs';

test('standard sounds do not replace Alien unit cues',()=>{
  assert.equal(deploymentCue('Diamonds',8),playCue);
  assert.equal(deploymentCue('Predator',12),playCue);
  assert.match(deploymentCue(ALIEN,DEMON),/demon-deploy/);
  assert.match(deploymentCue(ALIEN,DRONE),/drone-deploy/);
  assert.equal(deploymentCue(ALIEN,QUEEN),null);
});

test('online sounds use new server-confirmed slots, not the replaced Infiltration card or a repeat poll',()=>{
  const view=(round,phase,a,b)=>({round,phase,players:[{faction:'Afton Down',played:a},{faction:'Verd',played:b}]});
  const before=view(3,'play',[],[10]), after=view(3,'play',[10],[2]);
  assert.deepEqual(addedPlacements(before,after),[['Afton Down',10]]);
  assert.deepEqual(addedPlacements(after,after),[]);
  assert.deepEqual(addedPlacements(after,view(3,'shop',[10],[2,8])),[['Verd',8]]);
  assert.deepEqual(addedPlacements(after,view(4,'play',[],[3])),[]);
  assert.deepEqual(addedPlacements(null,after),[]);
});

test('shuffle plays once per round; mute and Alien restrictions are independent of music',async()=>{
  const output=[];
  const win=new EventTarget(),doc=new EventTarget();
  win.navigator={};
  win.AudioContext=class {
    state='running';
    destination={};
    decodeAudioData(value){return Promise.resolve(value);}
    createBufferSource(){return {connect(){},disconnect(){},start(){output.push(this.buffer);},stop(){}};}
  };
  win.fetch=async url=>({ok:true,arrayBuffer:async()=>url});
  let mute=false;
  const effects=installCardEffects({win,doc,storage:{getItem:key=>key.endsWith('soundEffects')&&mute?'off':null}});
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  effects.begin('Diamonds',ALIEN);
  effects.round('Diamonds',1);
  effects.round('Diamonds',1);
  effects.selected('Diamonds');
  effects.selected(ALIEN);
  effects.deployed(ALIEN,DRONE);
  await flush();
  assert.deepEqual(output,[shuffleCue,playCue,deploymentCue(ALIEN,DRONE)]);
  mute=true;
  effects.round('Diamonds',2);
  effects.deployed('Diamonds',3);
  mute=false;
  effects.round('Diamonds',2);
  effects.round('Diamonds',3);
  await flush();
  assert.deepEqual(output.slice(3),[shuffleCue]);
  effects.begin(ALIEN,'Verd');
  effects.round(ALIEN,1);
  effects.deployed('Verd',9);
  await flush();
  assert.equal(output.at(-1),playCue);
  assert.equal(output.length,5);
});
