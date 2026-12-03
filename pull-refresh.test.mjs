import test from 'node:test';
import assert from 'node:assert/strict';
import {installPullRefresh} from './pull-refresh-v1015.mjs';

function harness(){
 const surface=new EventTarget(), feedback=[];
 let screen='home',top=true,insideControl=false,refreshes=0;
 const enabled=()=>screen==='home'&&top;
 installPullRefresh({surface,canStart:()=>enabled()&&!insideControl,canContinue:enabled,onProgress:(...state)=>feedback.push(state),onRefresh:()=>refreshes++});
 function gesture(type,x,y,{count=1,cancelable=true}={}){
  const e=new Event(type,{cancelable});
  const t={identifier:1,clientX:x,clientY:y};
  e.touches=type==='touchend'?[]:Array(count).fill(t);
  e.changedTouches=[t];
  surface.dispatchEvent(e);
  return e.defaultPrevented;
 }
 return {gesture,feedback,refreshes:()=>refreshes,screen:v=>{screen=v},scroll:()=>{top=false},control:()=>{insideControl=true}};
}

test('downward pull arms at the threshold and refreshes once on release',()=>{
 const h=harness();
 h.gesture('touchstart',60,20);
 assert.equal(h.gesture('touchmove',60,68),true);
 assert.deepEqual(h.feedback.at(-1),[0.5,false]);
 assert.equal(h.gesture('touchmove',60,116),true);
 assert.deepEqual(h.feedback.at(-1),[1,true]);
 assert.equal(h.refreshes(),0);
 h.gesture('touchend',60,116);
 h.gesture('touchend',60,116);
 assert.equal(h.refreshes(),1);
});
test('a short pull or moving back above the threshold does not refresh',()=>{
 for(const moves of [[60],[120,80]]){
  const h=harness();h.gesture('touchstart',60,20);
  for(const y of moves)h.gesture('touchmove',60,y);
  h.gesture('touchend',60,moves.at(-1));
  assert.equal(h.refreshes(),0);
 }
});
test('normal scrolling, side swipes, and non-cancelable gestures are left alone',()=>{
 for(const [x,y,cancelable] of [[60,8,true],[100,28,true],[60,140,false]]){
  const h=harness();h.gesture('touchstart',60,20);
  assert.equal(h.gesture('touchmove',x,y,{cancelable}),false);
  h.gesture('touchend',x,y);
  assert.equal(h.refreshes(),0);
 }
});
test('do not capture combat, results, an already scrolled page, or an open panel control',()=>{
 for(const disable of [h=>h.screen('combat'),h=>h.screen('end'),h=>h.scroll(),h=>h.control()]){
  const h=harness();disable(h);
  h.gesture('touchstart',60,20);
  assert.equal(h.gesture('touchmove',60,140),false);
  h.gesture('touchend',60,140);
  assert.equal(h.refreshes(),0);
 }
});
test('a second finger, touch cancellation, or leaving the main menu cancels the gesture',()=>{
 for(const cancel of [h=>h.gesture('touchstart',63,140,{count:2}),h=>h.gesture('touchcancel',60,140),h=>h.screen('combat')]){
  const h=harness();
  h.gesture('touchstart',60,20);
  h.gesture('touchmove',60,140);
  cancel(h);
  h.gesture('touchend',60,140);
  assert.equal(h.refreshes(),0);
 }
});
