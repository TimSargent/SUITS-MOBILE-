import {start,standardRules,value,label,ALIEN,DRONE,DEMON,QUEEN} from './suits-core.mjs';
import {DECK_FACTIONS} from './deck-loadouts-v1156.mjs?v=1175';
import {mountCardInspector,createInspectorDismissal} from './card-inspector-v1167.mjs?v=1178';
import {collectibleFinish,collectibleIdentity} from './diamonds-collector-v1165.mjs?v=1175';

// Read the actual unmodified opening deck from the rules engine, including duplicates.
// This local, deterministic state is never persisted or played.
export function deckInspectionRanks(faction){
 if(!DECK_FACTIONS.includes(faction))return [];
 const {players:[p]}=start([faction,'Diamonds'],standardRules(),()=>.999);
 const ranks=[...p.hand,...p.deck];
 if(faction===ALIEN){const order=[DRONE,DEMON,QUEEN];return ranks.sort((a,b)=>order.indexOf(a)-order.indexOf(b))}
 return ranks.sort((a,b)=>(a===14?1:a)-(b===14?1:b));
}
// A hard horizontal flick traverses the deck; short deliberate swipes advance one card.
export function deckSwipeTarget(index,count,dx,dy,elapsed,width){
 if(count<1||Math.abs(dx)<18||Math.abs(dx)<=Math.abs(dy)*1.15)return null;
 const distance=Math.abs(dx),speed=distance/Math.max(1,elapsed),direction=dx<0?1:-1;
 if(distance>=60&&(speed>=.9||(distance>=width*.65&&elapsed<=380)))return direction>0?count-1:0;
 const step=Math.max(1,Math.min(3,Math.round(distance/Math.max(1,width*.68))));
 return Math.max(0,Math.min(count-1,index+direction*step));
}
const el=(tag,cls='',txt='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
const btn=(label,fn,cls='')=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
const nameFor=rank=>({14:'Ace',11:'Jack',12:'Queen',13:'King'}[rank]||label(rank));

export function mountDeckViewer({api,renderCard,ownedDeckFor,ownerName,ownerId,motion=()=>true}){
 const dialog=el('dialog','deck-viewer');dialog.setAttribute('aria-labelledby','deck-viewer-title');
 const header=el('header','deck-viewer-header'),heading=el('div','deck-viewer-heading'),title=el('h2','','Deck'),meta=el('p','deck-viewer-meta'),close=btn('×',()=>dismiss(),'deck-viewer-close');close.setAttribute('aria-label','Close deck inspection');title.id='deck-viewer-title';heading.append(title,meta);header.append(heading,close);
 const rail=el('div','deck-viewer-rail');rail.tabIndex=0;rail.setAttribute('aria-label','Deck cards, swipe or use arrow keys');rail.setAttribute('role','region');
 const nav=el('div','deck-viewer-nav'),prev=btn('‹',()=>goto(index-1),'deck-viewer-arrow'),next=btn('›',()=>goto(index+1),'deck-viewer-arrow'),count=el('span','deck-viewer-count');prev.setAttribute('aria-label','Previous card');next.setAttribute('aria-label','Next card');count.setAttribute('aria-live','polite');nav.append(prev,count,next);
 const hint=el('p','deck-viewer-hint','Swipe to browse · Flick to either end · Tap to inspect');
 dialog.append(header,rail,nav,hint);document.body.append(dialog);
 const inspector=mountCardInspector({root:rail,api,motion,collection:true});
 let items=[],index=0,activeOwner=null,trigger=null,raf=0,gesture=null;
 const shouldAnimate=()=>motion()&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const dismissal=createInspectorDismissal(dialog,()=>{if(dialog.open)dialog.close()},shouldAnimate,190);
 function paintIndex(i){index=Math.max(0,Math.min(i,items.length-1));count.textContent=items.length?(index+1)+' / '+items.length:'';prev.disabled=index===0;next.disabled=index>=items.length-1}
 function nearest(){const mid=rail.scrollLeft+rail.clientWidth/2;let best=0,d=Infinity;items.forEach((x,i)=>{const center=x.offsetLeft+x.offsetWidth/2,delta=Math.abs(center-mid);if(delta<d){d=delta;best=i}});return best}
 function onScroll(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(items.length)paintIndex(nearest())})}
 function goto(i,smooth=true){if(!items.length)return;const n=Math.max(0,Math.min(i,items.length-1)),item=items[n];paintIndex(n);rail.scrollTo({left:item.offsetLeft+item.offsetWidth/2-rail.clientWidth/2,behavior:smooth&&shouldAnimate()?'smooth':'instant'})}
 function dismiss(immediate=false){gesture=null;rail.classList.remove('is-dragging');inspector.reset();if(dialog.open)dismissal.dismiss(immediate)}
 function reset(){dismiss(true);inspector.reset(true);activeOwner=null;items=[];rail.replaceChildren();trigger=null}
 function open(loadout,source=null){
  const id=ownerId();if(!id||!DECK_FACTIONS.includes(loadout?.faction))return false;
  inspector.reset();dismissal.cancel();activeOwner=id;trigger=source;const faction=loadout.faction,ranks=deckInspectionRanks(faction);
  title.textContent=loadout.name||faction;
  meta.textContent=faction+' · '+ranks.length+' cards';
  items=ranks.map(rank=>{
   const owned=ownedDeckFor(faction,rank,loadout);
   const item=el('div','deck-viewer-item'),template=document.createElement('template');
   template.innerHTML=renderCard(rank,faction,'inspect-deck',owned);const card=template.content.firstElementChild;
   card.type='button';card.disabled=false;
   card.removeAttribute('data-action');card.setAttribute('aria-haspopup','dialog');
   const foil=owned&&collectibleFinish(rank,owned)==='foil';
   const caption=el('span','deck-viewer-caption',nameFor(rank)+' · '+value(rank)+' points'+(foil?' · Foil':'')+(owned?' · Nº '+collectibleIdentity(rank,owned)?.serial:''));
   item.append(card,caption);
   card.onclick=()=>{if(ownerId()!==activeOwner){reset();return}inspector.open({element:card,rank,name:nameFor(rank),faction,basePoints:value(rank),collectorId:card.dataset.collectorId||null},{ownerName:ownerName()},owned)};
   return item;
  });
  rail.replaceChildren(...items);dialog.classList.toggle('no-motion',!shouldAnimate());
  if(!dialog.open)dialog.showModal();goto(0,false);close.focus({preventScroll:true});return true;
 }
 // iOS native mandatory snap often stops a hard swipe after one card; explicitly
 // track the horizontal touch while leaving vertical movement and pinch zoom alone.
 rail.addEventListener('touchstart',e=>{
  if(e.touches.length!==1||!items.length){gesture=null;rail.classList.remove('is-dragging');return}
  const t=e.touches[0];gesture={id:t.identifier,x:t.clientX,y:t.clientY,at:performance.now(),scroll:rail.scrollLeft,index:nearest(),drag:false};
 },{passive:true});
 rail.addEventListener('touchmove',e=>{
  if(!gesture||e.touches.length!==1){gesture=null;rail.classList.remove('is-dragging');return}
  const t=e.touches[0];if(t.identifier!==gesture.id)return;
  const dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;
  if(!gesture.drag){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){gesture=null;return}if(Math.abs(dx)<10||Math.abs(dx)<=Math.abs(dy)*1.15)return;gesture.drag=true;rail.classList.add('is-dragging')}
  if(e.cancelable)e.preventDefault();
  rail.scrollLeft=gesture.scroll-dx;
 },{passive:false});
 rail.addEventListener('touchend',e=>{
  if(!gesture)return;const g=gesture,t=[...e.changedTouches].find(t=>t.identifier===g.id);if(!t)return;
  gesture=null;rail.classList.remove('is-dragging');
  const target=deckSwipeTarget(g.index,items.length,t.clientX-g.x,t.clientY-g.y,performance.now()-g.at,rail.clientWidth);
  if(g.drag||target!==null){if(e.cancelable)e.preventDefault();goto(target??nearest())}
 },{passive:false});
 rail.addEventListener('touchcancel',()=>{const dragged=gesture?.drag;gesture=null;rail.classList.remove('is-dragging');if(dragged)goto(nearest())},{passive:true});
 rail.addEventListener('scroll',onScroll,{passive:true});
 rail.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();goto(index+(e.key==='ArrowLeft'?-1:1))}});
 dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
 dialog.addEventListener('close',()=>{if(dialog.open)return;dismissal.cancel();inspector.reset();if(raf)cancelAnimationFrame(raf);raf=0;items=[];rail.replaceChildren();activeOwner=null;const target=trigger;trigger=null;if(target?.isConnected)target.focus({preventScroll:true})});
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()});
 // A different account in another tab must never retain the previous owner's artwork.
 addEventListener('storage',e=>{if(e.key==='suits.cloud.session.v1'&&dialog.open){let uid=null;try{uid=JSON.parse(e.newValue)?.user?.id}catch{}if(uid!==activeOwner)reset()}});
 return {open,reset};
}
