import {serializedCardMarkup} from './collection-base-decks-v1188.mjs?v=1201';
import {start,standardRules,value,label,ALIEN,DRONE,DEMON,QUEEN} from './suits-core.mjs';
import {DECK_FACTIONS} from './deck-loadouts-v1156.mjs?v=1202';
import {mountCardInspector,createInspectorDismissal} from './card-inspector-v1167.mjs?v=1223-1243';
import {collectibleFinish,collectibleIdentity,isAlienCollectible} from './diamonds-collector-v1165.mjs?v=1201';

// Read the actual unmodified opening deck from the rules engine, including duplicates.
// This local, deterministic state is never persisted or played.
export function deckInspectionRanks(faction){
 if(!DECK_FACTIONS.includes(faction))return [];
 const {players:[p]}=start([faction,'Diamonds'],standardRules(),()=>.999);
 const ranks=[...p.hand,...p.deck];
 if(faction===ALIEN){const order=[DRONE,DEMON,QUEEN];return ranks.sort((a,b)=>order.indexOf(a)-order.indexOf(b))}
 return ranks.sort((a,b)=>(a===14?1:a)-(b===14?1:b));
}
// Project the drag by a small, bounded amount of release momentum. No swipe
// teleports to an endpoint; faster flicks travel progressively farther.
export function deckSwipeTarget(index,count,dx,dy,elapsed,stride,releaseSpeed){
 if(count<1||Math.abs(dx)<18||Math.abs(dx)<=Math.abs(dy)*1.15)return null;
 const distance=Math.abs(dx),speed=Number.isFinite(releaseSpeed)?Math.max(0,releaseSpeed):distance/Math.max(1,elapsed),direction=dx<0?1:-1;
 const cardSpacing=Math.max(1,stride);
 const momentum=Math.min(cardSpacing*2.25,Math.max(0,speed-.25)*165);
 let step=Math.min(4,Math.round((distance+momentum)/cardSpacing));
 if(!step&&(distance>=cardSpacing*.16||(distance>=32&&speed>=.75)))step=1;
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
 const hint=el('p','deck-viewer-hint','Swipe to browse · Flick faster to glide farther · Tap to inspect');
 dialog.append(header,rail,nav,hint);document.body.append(dialog);
 const inspector=mountCardInspector({root:rail,api,motion,collection:true});
 let items=[],inspectionEntries=[],index=0,activeOwner=null,trigger=null,raf=0,gesture=null,slideFrame=0;
 const shouldAnimate=()=>motion()&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const dismissal=createInspectorDismissal(dialog,()=>{if(dialog.open)dialog.close()},shouldAnimate,190);
 function paintIndex(i){index=Math.max(0,Math.min(i,items.length-1));count.textContent=items.length?(index+1)+' / '+items.length:'';prev.disabled=index===0;next.disabled=index>=items.length-1}
 function nearest(){const mid=rail.scrollLeft+rail.clientWidth/2;let best=0,d=Infinity;items.forEach((x,i)=>{const center=x.offsetLeft+x.offsetWidth/2,delta=Math.abs(center-mid);if(delta<d){d=delta;best=i}});return best}
 function onScroll(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(items.length)paintIndex(nearest())})}
 function cancelSlide(keepSnapDisabled=false){
  if(slideFrame)cancelAnimationFrame(slideFrame);slideFrame=0;
  if(!keepSnapDisabled)rail.classList.remove('is-dragging');
 }
 function cardStride(){return items.length>1?Math.abs(items[1].offsetLeft-items[0].offsetLeft):items[0]?.offsetWidth||rail.clientWidth}
 function goto(i,smooth=true){
  if(!items.length)return;
  const n=Math.max(0,Math.min(i,items.length-1)),item=items[n],end=Math.max(0,Math.min(rail.scrollWidth-rail.clientWidth,item.offsetLeft+item.offsetWidth/2-rail.clientWidth/2));
  cancelSlide(true);
  if(!smooth||!shouldAnimate()){rail.scrollLeft=end;rail.classList.remove('is-dragging');paintIndex(n);return}
  // Keep snapping off while easing from the finger's actual release position.
  // Re-enable it only when the destination card is centered.
  rail.classList.add('is-dragging');
  const start=rail.scrollLeft,delta=end-start,at=performance.now(),duration=Math.min(750,Math.max(180,180+Math.abs(delta)*.65));
  if(Math.abs(delta)<1){rail.scrollLeft=end;rail.classList.remove('is-dragging');paintIndex(n);return}
  const glide=now=>{
   const t=Math.min(1,Math.max(0,(now-at)/duration)),ease=1-Math.pow(1-t,3);
   rail.scrollLeft=start+delta*ease;
   if(t<1){slideFrame=requestAnimationFrame(glide);return}
   slideFrame=0;rail.scrollLeft=end;rail.classList.remove('is-dragging');paintIndex(n);
  };
  slideFrame=requestAnimationFrame(glide);
 }
 function dismiss(immediate=false){gesture=null;cancelSlide();inspector.reset();if(dialog.open)dismissal.dismiss(immediate)}
 function reset(){dismiss(true);inspector.reset(true);activeOwner=null;items=[];rail.replaceChildren();trigger=null}
 function open(loadout,source=null){
  const id=ownerId();if(!id||!DECK_FACTIONS.includes(loadout?.faction))return false;
  inspector.reset();dismissal.cancel();activeOwner=id;trigger=source;const faction=loadout.faction,ranks=deckInspectionRanks(faction);
  title.textContent=loadout.name||faction;
  meta.textContent=faction+' · '+ranks.length+' cards';
  inspectionEntries=[];items=ranks.map((rank,index)=>{
   const owned=ownedDeckFor(faction,rank,loadout,index+1);
   const item=el('div','deck-viewer-item'),template=document.createElement('template');
   template.innerHTML=isAlienCollectible(faction)?serializedCardMarkup(rank,faction,'inspect-deck','',owned):renderCard(rank,faction,'inspect-deck',owned);const card=template.content.firstElementChild;
   card.type='button';card.disabled=false;
   card.removeAttribute('data-action');card.setAttribute('aria-haspopup','dialog');
   const foil=owned&&collectibleFinish(rank,owned)==='foil';
   const caption=el('span','deck-viewer-caption',nameFor(rank)+' · '+value(rank)+' points'+(foil?' · Foil':'')+(owned?' · Nº '+collectibleIdentity(rank,owned)?.serial:''));
   item.append(card,caption);
   const entry={row:{element:card,rank,name:nameFor(rank),faction,basePoints:value(rank),collectorId:card.dataset.collectorId||null},ctx:{ownerName:ownerName()},owned};inspectionEntries.push(entry);card.onclick=()=>{if(ownerId()!==activeOwner){reset();return}inspector.open(entry.row,entry.ctx,entry.owned,{entries:inspectionEntries,index})};
   return item;
  });
  rail.replaceChildren(...items);dialog.classList.toggle('no-motion',!shouldAnimate());
  if(!dialog.open)dialog.showModal();goto(0,false);close.focus({preventScroll:true});return true;
 }
 // iOS native mandatory snap often stops a hard swipe after one card; explicitly
 // track the horizontal touch while leaving vertical movement and pinch zoom alone.
 rail.addEventListener('touchstart',e=>{
  if(e.touches.length!==1||!items.length){gesture=null;cancelSlide();return}
  if(slideFrame)cancelSlide(true);
  const t=e.touches[0],at=performance.now();gesture={id:t.identifier,x:t.clientX,y:t.clientY,at,scroll:rail.scrollLeft,index:nearest(),drag:false,samples:[{x:t.clientX,at}]};
 },{passive:true});
 rail.addEventListener('touchmove',e=>{
  if(!gesture||e.touches.length!==1){gesture=null;rail.classList.remove('is-dragging');return}
  const t=e.touches[0];if(t.identifier!==gesture.id)return;
  const dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;
  if(!gesture.drag){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){gesture=null;cancelSlide();return}if(Math.abs(dx)<10||Math.abs(dx)<=Math.abs(dy)*1.15)return;gesture.drag=true;rail.classList.add('is-dragging')}
  if(e.cancelable)e.preventDefault();
  const at=performance.now();gesture.samples.push({x:t.clientX,at});
  while(gesture.samples.length>1&&at-gesture.samples[0].at>120)gesture.samples.shift();
  rail.scrollLeft=gesture.scroll-dx;
 },{passive:false});
 rail.addEventListener('touchend',e=>{
  if(!gesture)return;const g=gesture,t=[...e.changedTouches].find(t=>t.identifier===g.id);if(!t)return;
  gesture=null;
  const at=performance.now(),dx=t.clientX-g.x,recent=g.samples[0],last=g.samples.at(-1);
  const releaseSpeed=at-last.at>100?0:Math.max(0,(t.clientX-recent.x)*Math.sign(dx)/Math.max(1,at-recent.at));
  const target=deckSwipeTarget(g.index,items.length,dx,t.clientY-g.y,at-g.at,cardStride(),releaseSpeed);
  if(g.drag||target!==null){if(e.cancelable)e.preventDefault();goto(target??nearest())}else cancelSlide();
 },{passive:false});
 rail.addEventListener('touchcancel',()=>{const dragged=gesture?.drag;gesture=null;if(dragged)goto(nearest());else cancelSlide()},{passive:true});
 rail.addEventListener('scroll',onScroll,{passive:true});
 rail.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();goto(index+(e.key==='ArrowLeft'?-1:1))}});
 dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
 dialog.addEventListener('close',()=>{if(dialog.open)return;dismissal.cancel();cancelSlide();inspector.reset();if(raf)cancelAnimationFrame(raf);raf=0;items=[];rail.replaceChildren();activeOwner=null;const target=trigger;trigger=null;if(target?.isConnected)target.focus({preventScroll:true})});
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()});
 // A different account in another tab must never retain the previous owner's artwork.
 addEventListener('storage',e=>{if(e.key==='suits.cloud.session.v1'&&dialog.open){let uid=null;try{uid=JSON.parse(e.newValue)?.user?.id}catch{}if(uid!==activeOwner)reset()}});
 return {open,reset};
}
