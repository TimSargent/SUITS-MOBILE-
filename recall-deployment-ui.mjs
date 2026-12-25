// Keep the original slot and animate the actual deployed artwork after authority confirms.
export const recallButtonMarkup=()=>'<button type="button" class="card recall-deployment-card" data-action="recall-deploy" aria-label="Recall Card"><span aria-hidden="true">↶</span><strong>Recall Card</strong></button>';
export function recallHand(cards,recall){
 const items=[...cards];if(recall&&Number.isInteger(recall.index)&&recall.index>=0&&recall.index<=items.length)items.splice(recall.index,0,recallButtonMarkup());return items.join('');
}
// Presentation only: never extend the authority window, or delay a turn.
const recallPresented=new WeakMap();
export function syncRecallFade(root,scope,recall){
 const button=root.querySelector('.recall-deployment-card');
 if(!button||!recall){recallPresented.delete(root);return;}
 const key=JSON.stringify([scope,recall.index,recall.slot,recall.rank]);
 if(recallPresented.get(root)!==key){recallPresented.set(root,key);button.classList.add('recall-enter');}
}
export function captureRecallFlight(source,motion=true){
 if(!motion||!source?.animate)return ()=>{};
 const rect=source.getBoundingClientRect();if(!rect.width||!rect.height)return ()=>{};
 const ghost=source.cloneNode(true);ghost.removeAttribute('id');ghost.removeAttribute('data-action');ghost.setAttribute('aria-hidden','true');ghost.classList.add('recall-flight');ghost.classList.remove('deployed','arriving-card');
 return destination=>{
  const to=destination?.getBoundingClientRect();if(!to?.width||!to.height)return;
  ghost.style.cssText='position:fixed;left:'+rect.left+'px;top:'+rect.top+'px;width:'+rect.width+'px;height:'+rect.height+'px;z-index:120;pointer-events:none;transform-origin:top left;margin:0;';
  document.body.append(ghost);destination.style.visibility='hidden';
  const finish=()=>{ghost.remove();if(destination.isConnected)destination.style.visibility=''};
  try{const a=ghost.animate([{transform:'none'},{transform:'translate('+(to.left-rect.left)+'px,'+(to.top-rect.top)+'px) scale('+to.width/rect.width+','+to.height/rect.height+')'}],{duration:240,easing:'cubic-bezier(.22,.75,.22,1)',fill:'forwards'});a.finished.then(finish,finish);setTimeout(finish,450)}catch{finish()}
 };
}
