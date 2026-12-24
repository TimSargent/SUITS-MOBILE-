import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buttonForClick,installButtonClicks} from './button-click-v1078.mjs';
import {buttonForClick as currentButtonForClick} from './button-click-v1111.mjs';
import {menuClickCue} from './menu-sfx-v1078.mjs';
import {installCardEffects,standardDeploymentCue,playCue,deploymentCue,shuffleCue,debriefCue} from './card-sfx-v1111.mjs';
import {ALIEN, DRONE, DEMON, QUEEN} from './engine-v1051.mjs';
const control=(opts={})=>({matches:s=>s.startsWith('button')||(s.startsWith(':disabled')&&!!opts.custom)||(s==='a[href]'&&!!opts.href),closest:()=>opts.inert,hasAttribute:()=>false,href:opts.href});
const click=(node, opts={})=>({button:0,isTrusted:true,composedPath:()=>[{tagName:'SPAN'},node],preventDefault(){this.defaultPrevented=true;},...opts});
test('ordinary controls click once; custom, disabled, inert and synthetic clicks are ignored',()=>{
  const b=control();
  assert.equal(buttonForClick(click(b)),b);
  assert.equal(buttonForClick(click(b,{isTrusted:false})),null);
  assert.equal(buttonForClick(click(b,{button:1})),null);
  assert.equal(buttonForClick(click(control({inert:true}))),null);
  assert.equal(buttonForClick(click(control({custom:true}))),null);
  let plays=0;
  const handlers=[];
  installButtonClicks({doc:{addEventListener:(type,fn)=>handlers.push(fn)},win:{},sound:{play(){plays++;return true;}}});
  const e=click(b);
  handlers[0](e);handlers[1](e);
  assert.equal(plays,1);
});
test('local button links allow the click to sound without preventing modified navigation',()=>{
  const handlers=[],nav=[];
  let enabled=true;
  installButtonClicks({doc:{addEventListener:(type,fn)=>handlers.push(fn)},win:{setTimeout:fn=>fn(),location:{origin:'https://example.com',href:'https://example.com/',assign:url=>nav.push(url)}},sound:{play:()=>enabled}});
  const b=control({href:'https://example.com/play'});
  const send=e=>{for(const f of handlers)f(e);return e.defaultPrevented;};
  assert.equal(send(click(b)),true);
  assert.equal(send(click(b,{ctrlKey:true})),undefined);
  enabled=false;
  assert.equal(send(click(b)),undefined);
  assert.deepEqual(nav,['https://example.com/play']);
});
test('card deploys choose the quieter asset, while CP selection and custom cues stay unchanged',async()=>{
 const output=[],doc=new EventTarget(),win=new EventTarget();
 win.navigator={};
 win.AudioContext=class {
  state='running'; destination={};
  decodeAudioData(url){return Promise.resolve(url);}
  createBufferSource(){return {connect(){},disconnect(){},start(){output.push(this.buffer);},stop(){}};}
 };
 win.fetch=async url=>({ok:true,arrayBuffer:async()=>url});
 const effects=installCardEffects({win,doc});
 effects.begin('Verd',ALIEN,{hasDebrief:true});
 await new Promise(resolve=>setImmediate(resolve));
 effects.round('Verd',1);
 effects.selected('Verd');
 effects.deployed('Verd',4);
 effects.deployed(ALIEN,DRONE);
 effects.deployed(ALIEN,DEMON);
 effects.deployed(ALIEN,QUEEN);
 effects.debrief(1);
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(output,[shuffleCue,playCue,standardDeploymentCue,deploymentCue(ALIEN,DRONE),deploymentCue(ALIEN,DEMON),debriefCue]);
 assert.equal(menuClickCue,'./assets/menu-toggle-v1060.mp3');
});
test('active game pages share the default and use the adjusted mix, preserving the dedicated Start Match and preview',()=>{
 const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
 const home=file('accounts-v070.html'),pvp=file('multiplayer-v100.html');
 for(const html of [home,pvp,file('academy-v080.html'),file('dev-room.html')]) {
  assert.match(html,/installButtonClicks\(/);
 }
 for(const html of [home,pvp]) assert.match(html,/card-sfx-v1111\.mjs/);
 assert.match(file('academy-v080.html'),/tutorial=basics/);
 assert.match(home,/id="new" data-own-sfx/);
 assert.match(home,/id="test-sound-effects" data-own-sfx/);
 assert.doesNotMatch(home,/menuSound\.play\(\)/);
 assert.equal(home.match(/id="game-version" data-version="([\d.]+)"/)[1],pvp.match(/id="pvp-build">([\d.]+)/)[1]);
});

test('click path ignores non-element objects with a non-function matches property',()=>{
 for(const fn of [buttonForClick,currentButtonForClick]){
  const e={isTrusted:true,button:0,composedPath:()=>[{tagName:'DIV',matches:()=>false},{matches:{tagName:'SECTION'}}]};
  assert.equal(fn(e),null);
 }
});
