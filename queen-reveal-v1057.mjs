const art='./assets/queen-silhouette-v1057.webp';
let active=null, preload;
export function queenRevealOutcome(match,alien='Alien Collective'){
 if(match?.phase!=='end'||match.players?.[0]?.faction!==alien)return null;
 return match.winner===0?'victory':match.winner===1?'defeat':null;
}
export function warmQueenReveal(){
 if(!preload){preload=new Image();preload.src=art;}
}
export function cancelQueenReveal(){active?.dispose(false);}
export function playQueenReveal(source,outcome,onRecap){
 if(!source.open||!outcome||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
 cancelQueenReveal();
 const bounds=source.getBoundingClientRect(), stage=document.createElement('dialog');
 const title=outcome==='victory'?'Victory':'Defeat';
 stage.className='queen-reveal';stage.dataset.outcome=outcome;stage.setAttribute('aria-label',title+'. Tap or press Escape to view match results.');
 stage.innerHTML=`<svg class="queen-svg" aria-hidden="true" width="0" height="0"><defs>
 <filter id="queen-melt-distortion" x="-40%" y="-25%" width="180%" height="180%" color-interpolation-filters="sRGB">
 <feTurbulence type="fractalNoise" baseFrequency=".027 .011" numOctaves="3" seed="21" result="current"/>
 <feDisplacementMap in="SourceGraphic" in2="current" scale="0" xChannelSelector="R" yChannelSelector="G">
 <animate attributeName="scale" values="0;14;58;96" keyTimes="0;.28;.66;1" dur="990ms" fill="freeze" begin="indefinite"/>
 </feDisplacementMap></filter></defs></svg>
 <div class="queen-reveal-veil" aria-hidden="true"></div>
 <figure class="queen-reveal-portrait" aria-hidden="true"><img src="${art}" alt="" width="640" height="960"><i></i><i></i></figure>
 <h2 class="queen-reveal-title" aria-hidden="true">${title}</h2>
 <button type="button" class="queen-reveal-skip" aria-label="Skip animation and view match results"></button>`;
 const plate=document.createElement('div');
 plate.className='queen-reveal-plate';plate.setAttribute('aria-hidden','true');plate.inert=true;
 Object.assign(plate.style,{left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:bounds.height+'px'});
 for(const node of source.children){
  const copy=node.cloneNode(true);copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));plate.append(copy);
 }
 const plateScroll=source.scrollTop;stage.append(plate);document.body.append(stage);
 try{stage.showModal();}catch{stage.remove();return false;}
 plate.scrollTop=plateScroll;source.close();
 let rendered=false,closed=false,showTimer,closeTimer;
 function showRecap(){if(!rendered){rendered=true;onRecap();}}
 function onVisibility(){if(document.hidden)dispose(true);}
 function dispose(goToRecap){
  if(closed)return;closed=true;
  clearTimeout(showTimer);clearTimeout(closeTimer);
  document.removeEventListener('visibilitychange',onVisibility);
  if(active?.stage===stage)active=null;
  if(goToRecap)showRecap();
  if(stage.open)stage.close();
  stage.remove();
  if(goToRecap){const heading=document.querySelector('.match-summary h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
 }
 active={stage,dispose};
 stage.addEventListener('cancel',e=>{e.preventDefault();dispose(true)});
 stage.querySelector('button').addEventListener('click',()=>dispose(true));
 document.addEventListener('visibilitychange',onVisibility);
 stage.querySelector('animate')?.beginElement?.();
 showTimer=setTimeout(()=>{showRecap();stage.classList.add('queen-reveal-out');},1730);
 closeTimer=setTimeout(()=>dispose(true),2210);
 return true;
}
