const art='./assets/queen-silhouette-v1057.webp';
const markup='<div class="queen-reveal-scene" aria-hidden="true"><div class="queen-reveal-veil"></div><figure class="queen-reveal-portrait"><img alt="" width="640" height="960"><i></i><i></i></figure><h2 class="queen-reveal-title"></h2></div>';
let active=null,preload;
export function queenRevealOutcome(match,alien='Alien Collective'){
 if(match?.phase!=='end'||match.players?.[0]?.faction!==alien)return null;
 return match.winner===0?'victory':match.winner===1?'defeat':null;
}
export function warmQueenReveal(){
 if(!preload){preload=new Image();preload.src=art;preload.decode?.().catch(()=>{});}
}
export function cancelQueenReveal(){active?.dispose(false);}
export function playQueenReveal(source,outcome,onRecap){
 if(!source.open||!outcome||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
 cancelQueenReveal();
 const bounds=source.getBoundingClientRect(), scroll=source.scrollTop;
 const plate=document.createElement('div'), content=document.createElement('div'), skip=document.createElement('button');
 const viewport=window.visualViewport;
 const sceneName=outcome==='victory'?'Victory':'Defeat';
 const originalLabel=source.getAttribute('aria-label');
 plate.className='queen-reveal-plate';content.className='queen-reveal-content';content.inert=true;
 Object.assign(plate.style,{left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:bounds.height+'px'});
 // Move the real debrief into the same geometry inside its existing modal. Do not
 // close/reopen the top layer, clone IDs, or animate a live SVG filter on iOS.
 content.append(...source.childNodes);plate.append(content);
 source.insertAdjacentHTML('beforeend',markup);
 const scene=source.querySelector('.queen-reveal-scene');
 scene.querySelector('img').src=art;
 scene.querySelector('h2').textContent=sceneName;
 skip.type='button';skip.className='queen-reveal-skip';skip.setAttribute('aria-label','Skip animation and view match results');
 source.dataset.outcome=outcome;
 source.setAttribute('aria-label',sceneName+'. Tap or press Escape to view match results.');
 source.classList.add('queen-reveal');
 source.append(plate,skip);content.scrollTop=scroll;skip.focus({preventScroll:true});
 let rendered=false,closed=false,leaving=false,hold,deadline,frame;
 function showRecap(){if(!rendered){rendered=true;onRecap();}}
 function onVisibility(){if(document.hidden)dispose(true);}
 function onCancel(e){e.preventDefault();dispose(true);}
 function onEnd(e){if(e.target===scene&&e.animationName==='queen-reveal-fade')dispose(true);}
 function dispose(goToRecap){
  if(closed)return;closed=true;
  clearTimeout(hold);clearTimeout(deadline);cancelAnimationFrame(frame);
  document.removeEventListener('visibilitychange',onVisibility);
  source.removeEventListener('animationend',onEnd);
  source.removeEventListener('cancel',onCancel,true);
  viewport?.removeEventListener('resize',onResize);
  if(active?.source===source)active=null;
  try {if(goToRecap)showRecap();} finally {
   if(source.open)source.close();
   source.classList.remove('queen-reveal','queen-reveal-out');
   delete source.dataset.outcome;
   if(originalLabel===null)source.removeAttribute('aria-label');else source.setAttribute('aria-label',originalLabel);
   scene.remove();skip.remove();plate.replaceWith(...content.childNodes);
   if(goToRecap){const heading=document.querySelector('.match-summary h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
  }
 }
 function onResize(){if(Math.abs(source.clientWidth-boundsViewportWidth)>8)dispose(true);}
 const boundsViewportWidth=source.clientWidth;
 function fadeToRecap(){
  if(closed||leaving)return;leaving=true;showRecap();
  // Let the recap lay out behind the opaque scene before the crossfade starts.
  frame=requestAnimationFrame(()=>{if(!closed)source.classList.add('queen-reveal-out');});
  deadline=setTimeout(()=>dispose(true),720);
 }
 active={source,dispose};
 source.addEventListener('cancel',onCancel,true);
 source.addEventListener('animationend',onEnd);
 skip.addEventListener('click',()=>dispose(true));
 document.addEventListener('visibilitychange',onVisibility);
 viewport?.addEventListener('resize',onResize);
 hold=setTimeout(fadeToRecap,1740);
 return true;
}
