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

// Visual snapshot fades away while the real view changes immediately; it cannot receive input.
export function fadeAway(el,allowed=()=>true){
 if(!el||!allowed()||!el.animate||!el.children.length||el.hidden)return;
 const rect=el.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const old=el.cloneNode(true),style=getComputedStyle(el);old.removeAttribute('id');old.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));old.inert=true;old.setAttribute('aria-hidden','true');
 Object.assign(old.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',margin:'0',display:style.display,gridTemplateColumns:style.gridTemplateColumns,gridTemplateRows:style.gridTemplateRows,gap:style.gap,overflow:'hidden',pointerEvents:'none',zIndex:'25',opacity:'1',background:'transparent'});old.classList.remove('enter');document.body.append(old);const anim=old.animate([{opacity:1},{opacity:0}],{duration:105,easing:'ease-in',fill:'forwards'});anim.finished.catch(()=>{}).finally(()=>old.remove());
}
