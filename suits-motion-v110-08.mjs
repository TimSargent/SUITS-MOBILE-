// Shared motion: latest intent wins. No delayed gameplay or selection state.
const active=new WeakMap();
export function fadeIn(el,allowed=()=>true){
 if(!el||!allowed()||!el.animate)return;
 el.animate([{opacity:.25},{opacity:1}],{duration:150,easing:'ease-out'});
}
export function fadeUpdate(el,value,apply,allowed=()=>true){
 if(!el)return;
 let state=active.get(el);
 if(!state){state={current:typeof value==='string'?el.textContent:undefined,target:undefined,running:false,animation:null,rev:0};active.set(el,state)}
 if(Object.is(state.target,value)&&state.running)return;
 if(!state.running&&Object.is(state.current,value))return;
 state.target=value;
 if(!allowed()||!el.animate){state.rev++;state.animation?.cancel();state.running=false;apply(el,value);state.current=value;return}
 if(state.running)return;
 if(!el.textContent.trim()&&el.children.length===0){apply(el,value);state.current=value;fadeIn(el,allowed);return}
 state.running=true;const rev=++state.rev;
 (async()=>{
  try{
   while(!Object.is(state.current,state.target)&&state.rev===rev&&el.isConnected){
    state.animation=el.animate([{opacity:1},{opacity:0}],{duration:85,easing:'ease-in',fill:'forwards'});
    await state.animation.finished;if(state.rev!==rev||!el.isConnected)return;
    apply(el,state.target);state.current=state.target;state.animation.cancel();
    state.animation=el.animate([{opacity:0},{opacity:1}],{duration:145,easing:'ease-out',fill:'forwards'});
    await state.animation.finished;if(state.rev!==rev)return;state.animation.cancel();
   }
  }catch{}finally{if(state.rev===rev){state.animation?.cancel();state.running=false}}
 })();
}
