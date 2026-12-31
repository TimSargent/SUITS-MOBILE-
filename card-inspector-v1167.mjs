import {physicalCoordinates} from './universal-abilities-v1155.mjs';
import {mountCollectiveFoil} from './collective-foil-v1200.mjs?v=1200';
import {crystallineArtwork} from './crystalline-cards-v1191.mjs?v=1201';
import {renderCardLegacy} from './card-legacy-v1174.mjs';
import {collectibleIdentity,collectibleFinish,deckForFaction,isAlienCollectible} from './diamonds-collector-v1165.mjs?v=1201';

const modeNames={career:'Career',competitive:'Competitive',practice:'Practice',warfare:'Warfare',tables:'Tables'};
const node=(tag,cls='',text='')=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text)x.textContent=text;return x};
const dateText=t=>{if(!t)return 'Not recorded';const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'Not recorded'};
const dateTime=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'Date unavailable'};
export function verifiedIdentity(row,deck){
 deck=deckForFaction(deck,row?.faction,row?.rank,row?.collectorId);
 const id=collectibleIdentity(row?.rank,deck);
 return id&&row.faction===deck.faction&&row.collectorId===id.cardId?id:null;
}
// Public match appearance is an already-revealed server slot, not inventory.
export function inspectionIdentity(row,privateDecks){
 const own=deckForFaction(privateDecks,row?.faction,row?.rank,row?.collectorId);
 const publicDeck=row?.publicAppearance;
 const publicId=publicDeck?.owner_user_id&&publicDeck.card_id===row.collectorId?verifiedIdentity(row,publicDeck):null;
 const privateId=verifiedIdentity(row,own);
 if(privateId&&(!publicId||publicDeck.owner_user_id===own.owner_user_id))return {id:privateId,deck:own,publicOnly:false};
 if(publicId)return {id:publicId,deck:publicDeck,publicOnly:true};
 return {id:null,deck:null,publicOnly:false};
}
export function deploymentObservation(row,deck,context){
 deck=deckForFaction(deck,row?.faction,row?.rank,row?.collectorId);
 const id=verifiedIdentity(row,deck);
 const physical=physicalCoordinates(row?.rawRank);
 if(!id||(isAlienCollectible(deck?.faction)&&(!physical||physical.faction!==deck.faction||physical.position!==Number(id.position)))||!deck?.owner_user_id||!context?.record||!Object.hasOwn(modeNames,context.mode)||
   typeof context.matchId!=='string'||!context.matchId||context.matchId.length>128||
   !Number.isInteger(context.round)||context.round<1||context.round>100)return null;
 return {faction:deck.faction,edition:deck.edition,serial:deck.serial,card_position:Number(id.position),owner_user_id:deck.owner_user_id,mode:context.mode,match_id:context.matchId,round_no:context.round};
}
const eventKey=r=>[r.owner_user_id,r.faction,r.edition,r.serial,r.card_position,r.mode,r.match_id,r.round_no].join(':');

// Collect only actually visible, serialized deployments, once per card per engagement.
// This is a client observation, not a validated match result or a reward ledger.
export function createDeploymentRecorder(api,now=()=>Date.now()){
 let pending=new Map(),seen=new Set(),owner=null,flight=null,nextTry=0,generation=0;
 function reset(nextOwner=null){generation++;pending=new Map();seen=new Set();owner=nextOwner;flight=null;nextTry=0;}
 function add(rows,deck,context){
  const nextOwner=(Array.isArray(deck)?deck[0]:deck)?.owner_user_id??null;
  if(owner!==nextOwner)reset(nextOwner);
  if(!api||!owner)return;
  for(const row of rows){const e=deploymentObservation(row,deck,context);if(e&&e.owner_user_id===owner&&!seen.has(eventKey(e))&&!pending.has(eventKey(e)))pending.set(eventKey(e),e)}
  // Keep offline retry memory bounded. No gameplay operation depends on this queue.
  while(pending.size>500)pending.delete(pending.keys().next().value);
  void flush();
 }
 function flush(){
  if(flight)return flight;
  if(!api||!pending.size||now()<nextTry)return Promise.resolve(false);
  const batch=[...pending.values()].slice(0,40),gen=generation;
  flight=Promise.resolve().then(()=>api.recordCollectibleEvents(batch)).then(ok=>{
   if(gen!==generation)return false;
   if(ok!==true){nextTry=now()+5000;return false}
   for(const e of batch){const k=eventKey(e);pending.delete(k);seen.add(k)}
   while(seen.size>10000)seen.delete(seen.values().next().value);
   return true;
  }).catch(()=>{if(gen===generation)nextTry=now()+5000;return false}).finally(()=>{if(gen===generation){flight=null;if(pending.size&&now()>=nextTry)void flush()}});
  return flight;
 }
 return {add,flush,reset};
}
export function inspectRows(field,played,describe){
 if(!field||!Array.isArray(played))return [];
 const cards=[...field.querySelectorAll(':scope > .card:not(.slot)')];
 return played.flatMap((rank,slot)=>cards[slot]?[{...describe(rank,slot),...(physicalCoordinates(rank)?{rawRank:rank}:{}),element:cards[slot],collectorId:cards[slot].dataset.collectorId||null}]:[]);
}
// Dismiss with a brief visual tail, but allow a new selection or navigation to cancel it.
export function createInspectorDismissal(element,finish,motion,duration){
 let timer=null;
 function cancel(){if(timer!==null)clearTimeout(timer);timer=null;element.classList.remove('is-leaving')}
 function dismiss(immediate=false){
  if(timer!==null&&!immediate)return;
  cancel();
  if(immediate||!motion()){finish();return}
  element.classList.add('is-leaving');
  timer=setTimeout(()=>{timer=null;finish();element.classList.remove('is-leaving')},duration);
 }
 return {cancel,dismiss};
}
export function mountCardInspector({root,api=null,motion=()=>true,collection=false}){
 const recorder=createDeploymentRecorder(api);
 const bubble=node('button','card-inspect-bubble','Inspect');bubble.type='button';bubble.hidden=true;document.body.append(bubble);
 const dialog=node('dialog','card-inspector');if(collection)dialog.classList.add('collection-inspector');dialog.setAttribute('aria-label','Inspect card');
 const header=node('div','card-inspect-header'),title=node('h2','','Inspect card'),close=node('button','card-inspect-close','×');close.type='button';close.setAttribute('aria-label','Close card inspector');header.append(title,close);
 const layout=node('div','card-inspect-layout'),stage=node('div','card-inspect-stage'),flipper=node('div','card-inspect-flipper'),front=node('div','card-inspect-front'),back=node('div','card-inspect-back'),flip=node('button','card-inspect-toggle','Flip card');flip.type='button';flip.setAttribute('aria-pressed','false');stage.setAttribute('role','group');stage.setAttribute('aria-label','Card preview');
 flipper.append(front,back);stage.append(flip,flipper);layout.append(stage);
 const footer=node('p','card-inspect-footer',collection?'Tap card to flip':'Tap card to flip · Match timer continues while inspecting.');const foilPreview=node('button','card-inspect-foil-preview','Preview foil');foilPreview.type='button';foilPreview.hidden=true;foilPreview.setAttribute('aria-pressed','false');dialog.append(header,layout,foilPreview,footer);document.body.append(dialog);
 const controls=node('div','collection-inspect-controls'),nav=node('div','collection-inspect-nav'),prev=node('button','','‹'),next=node('button','','›'),counter=node('span');prev.type=next.type='button';prev.setAttribute('aria-label','Previous card');next.setAttribute('aria-label','Next card');counter.setAttribute('aria-live','polite');nav.append(prev,counter,next);
 if(collection){controls.append(flip,foilPreview);dialog.insertBefore(controls,footer);dialog.insertBefore(nav,footer);footer.hidden=true;flip.onclick=()=>toggleFlip(!flipped)}
 let entries=new Map(),selection=null,active=null,context=null,deck=null,flipped=false,token=0,focusCard=null,browse=null;
 function move(delta){
  if(!browse||!dialog.open)return;const i=browse.index+delta;if(i<0||i>=browse.entries.length)return;
  const item=browse.entries[i];if(!item.row.element.isConnected)return;
  browse.index=i;open(item.row,item.ctx,item.owned,browse,true);
 }
 function paintNav(){nav.hidden=!collection||!browse||browse.entries.length<2;if(!browse)return;counter.textContent=(browse.index+1)+' / '+browse.entries.length;prev.disabled=browse.index===0;next.disabled=browse.index===browse.entries.length-1;}
 prev.onclick=()=>move(-1);next.onclick=()=>move(1);
 dialog.addEventListener('keydown',e=>{if(collection&&browse&&!flipped&&['ArrowLeft','ArrowRight'].includes(e.key)&&!e.target.closest('input,textarea,select')){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}});
 
 const surfaceMotion=()=>motion()&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const collectiveLight=mountCollectiveFoil(front,{motion:()=>surfaceMotion()&&!flipped&&dialog.open});
 const bubbleDismiss=createInspectorDismissal(bubble,()=>{bubble.hidden=true},surfaceMotion,145);
 const dialogDismiss=createInspectorDismissal(dialog,()=>{if(dialog.open)dialog.close()},surfaceMotion,190);
 function hideBubble(immediate=false){selection=null;if(!bubble.hidden)bubbleDismiss.dismiss(immediate)}
 function setMotion(element){element.classList.toggle('no-motion',!surfaceMotion())}
 function position(){
  if(!selection)return;const row=entries.get(selection);if(!row?.element.isConnected){hideBubble();return}
  const rect=row.element.getBoundingClientRect(),v=window.visualViewport,w=v?.width||window.innerWidth,h=v?.height||window.innerHeight;
  if(rect.bottom<0||rect.top>h||rect.right<0||rect.left>w){hideBubble();return}
  bubbleDismiss.cancel();setMotion(bubble);bubble.hidden=false;const bw=bubble.offsetWidth,bh=bubble.offsetHeight;
  bubble.style.left=Math.max(6,Math.min(w-bw-6,rect.left+rect.width/2-bw/2))+'px';
  bubble.style.top=Math.max(6,rect.top-bh-5>0?rect.top-bh-5:Math.min(h-bh-6,rect.bottom+5))+'px';
 }
 function closeDialog(immediate=false){collectiveLight.stop();if(dialog.open)dialogDismiss.dismiss(immediate)}
 function preview(original){
  const c=original.cloneNode(true);
  for(const a of [...c.attributes])if(a.name.startsWith('data-')||a.name==='id'||a.name==='aria-haspopup'||a.name==='aria-describedby')c.removeAttribute(a.name);
  c.classList.remove('field-effect','deployed','mark','pending-card','arriving-card','swap-ready','swap-target','sabotage-target','table-rank','collector-inspectable','swarm-boost','swarm-blocked','field-protected','overclock-card','mimic-pulse','mimic-effect','mimic-changed','mimic-copy','mimic-exchange','mimic-pending');
  c.classList.add('inspect-preview-card');c.disabled=true;c.tabIndex=-1;c.removeAttribute('style');
  c.querySelectorAll('.field-effect-orbit,.field-effect-number,.field-effect-tag,.race-effective,.universal-card-note,.mimic-effect-tag').forEach(n=>n.remove());
  return c;
 }
 function field(dl,label,value){if(value==null||value==='')return;dl.append(node('dt','',label),node('dd','',String(value)))}
 function renderCollectionBack(row,id,ownedDeck,ownerName){
  back.replaceChildren();const heading=node('h3','card-inspect-back-title',row.name||'Card');back.append(heading,node('p','card-inspect-back-faction',row.faction));
  const dl=node('dl','card-inspect-data');field(dl,'Base combat value',row.basePoints);if(row.effectivePoints!==undefined&&row.effectivePoints!==row.basePoints)field(dl,'Deployed value',row.effectivePoints);back.append(dl);
  if(!id){back.append(node('p','card-inspect-history-caption',row.catalogPreview?'Catalog preview · Not owned or tradable':'Base card · No serialized collectible'));return {}}
  field(dl,'Finish',collectibleFinish(row.rank,ownedDeck)==='foil'?'Holographic foil':'Standard');field(dl,'Edition',id.edition);field(dl,'Deck serial','Nº '+id.serial);field(dl,'Card',id.position+'/13');
  function section(label){const d=node('details','collection-inspect-section');d.append(node('summary','',label));const content=node('div','collection-section-content');d.append(content);back.append(d);return {d,content}}
  const l=section('Card legacy'),p=section('Identity & provenance'),h=section('Card history');
  const identity=node('dl','card-inspect-data');field(identity,'Series',ownedDeck.faction+' collector');field(identity,'Unique ID',id.cardId);
  if(ownedDeck.art_variant==='joshua-relic')field(identity,'Artwork',({14:'Ark of the Covenant',11:'Caleb',12:'Rahab',13:'Joshua · Limestone relic'}[row.rank]));
  field(identity,'Registered owner',ownerName||'Your account');if(ownedDeck.awarded_at)field(identity,'Issued',dateText(ownedDeck.awarded_at));p.content.append(identity);
  const provenance=node('div'),timeline=node('div','card-inspect-timeline'),legacy=node('div','card-legacy-slot');p.content.append(provenance);l.content.append(legacy);
  if(ownedDeck.awarded_at){const event=node('div','card-inspect-history-event');event.append(node('b','','Edition '+id.edition+' issued'),node('small','',dateTime(ownedDeck.awarded_at)));h.content.append(event)}
  if(collectibleFinish(row.rank,ownedDeck)==='foil'&&ownedDeck.foil_awarded_at){const event=node('div','card-inspect-history-event');event.append(node('b','','Holographic foil awarded'),node('small','',dateTime(ownedDeck.foil_awarded_at)));h.content.append(event)}
  h.content.append(timeline);
  for(const {d} of [l,p,h])d.addEventListener('toggle',()=>{if(d.open&&active?.legacy===legacy&&!active.loaded)void loadHistory(active)});
  return {timeline,legacy,provenance};
 }
 function renderBack(row,id,ownedDeck,ownerName,publicOnly=false){
  if(collection&&!publicOnly)return renderCollectionBack(row,id,ownedDeck,ownerName);
 
  back.replaceChildren();const heading=node('h3','card-inspect-back-title',row.name||'Card');back.append(heading,node('p','card-inspect-back-faction',row.faction));
  const dl=node('dl','card-inspect-data');
  field(dl,'Rank / unit',row.name);field(dl,'Base combat value',row.basePoints);if(row.effectivePoints!==undefined&&row.effectivePoints!==row.basePoints)field(dl,'Deployed value',row.effectivePoints);
  if(id){
   field(dl,'Series',ownedDeck.faction+' collector');if(ownedDeck.art_variant==='joshua-relic')field(dl,'Artwork',({14:'Ark of the Covenant',11:'Caleb',12:'Rahab',13:'Joshua · Limestone relic'}[row.rank]));field(dl,'Finish',collectibleFinish(row.rank,ownedDeck)==='foil'?'Holographic foil':'Standard');field(dl,'Edition',id.edition);field(dl,'Deck serial','Nº '+id.serial);field(dl,'Card',id.position+'/13');field(dl,'Unique ID',id.cardId);if(!publicOnly){field(dl,'Registered owner',ownerName||'Your account');field(dl,'Issued',dateText(ownedDeck.awarded_at));}
  }else field(dl,'Collectible ID','Not available');
  const legacy=node('div','card-legacy-slot');back.append(dl,legacy,node('h4','card-inspect-history-title','History'));
  const history=node('div','card-inspect-history');
  if(!publicOnly&&id&&ownedDeck.awarded_at){const e=node('div','card-inspect-history-event');e.append(node('b','','Edition 01 issued'),node('small','',dateTime(ownedDeck.awarded_at)));history.append(e)}
  if(!publicOnly&&id&&collectibleFinish(row.rank,ownedDeck)==='foil'&&ownedDeck.foil_awarded_at){const e=node('div','card-inspect-history-event');e.append(node('b','','Holographic foil awarded'),node('small','',dateTime(ownedDeck.foil_awarded_at)));history.append(e)}
  if(publicOnly)history.append(node('p','','Verified revealed collectible. Private card legacy is available to its owner.'));else if(!id)history.append(node('p','','No account-bound collectible history is available for this card.'));
  const timeline=node('div','card-inspect-timeline');history.append(timeline);back.append(history);
  return {timeline,legacy};
 }
 function resetCollectiveLight(){collectiveLight.auto()}
 function setCrystalFoil(on){
  const art=active?.crystalArt,img=front.querySelector('.crystal-face img');
  const collective=active?.collectiveFoil?front.querySelector('.collector-collective img.alien-face'):null;
  on=!!on&&((!!art&&!!img)||!!collective);
  if(img&&art)img.src=on?(surfaceMotion()?art.animated:art.foil):art.standard;
  collectiveLight.stop();
  if(collective){collective.src=on?collective.dataset.collectiveFoil:collective.dataset.collectiveStandard;
    if(on&&dialog.open&&!flipped)collectiveLight.start(collective,collective.dataset.collectiveArt);
  }
  foilPreview.setAttribute('aria-pressed',String(on));foilPreview.textContent=on?'Show standard':'Show foil';
  if(art&&!on)foilPreview.textContent='Preview foil';
 }
 foilPreview.onclick=()=>setCrystalFoil(foilPreview.getAttribute('aria-pressed')!=='true');
 function toggleFlip(on){
  foilPreview.hidden=on||!(active?.crystalArt||active?.collectiveFoil);
  flipped=on;collectiveLight.stop();if(!on&&active?.collectiveFoil&&foilPreview.getAttribute('aria-pressed')==='true'){const img=front.querySelector('.collector-collective img.alien-face');if(img)collectiveLight.start(img,img.dataset.collectiveArt)}flipper.classList.toggle('is-flipped',on);if(collection){dialog.classList.toggle('collection-back-open',on);dialog.scrollTop=0}flipper.classList.toggle('no-motion',!surfaceMotion());front.setAttribute('aria-hidden',String(on));back.setAttribute('aria-hidden',String(!on));
  front.inert=on;back.inert=!on;flip.setAttribute('aria-pressed',String(on));flip.textContent=on?'Show card front':'Show card back';
  footer.textContent=(on?'Tap card to return · Scroll for card history':'Tap card to flip')+(collection?'':' · Match timer continues while inspecting.');
  if(on&&!collection&&active&&!active.loaded&&active.id&&!active.publicOnly)void loadHistory(active);
 }
 async function loadHistory(view){
  view.loaded=true;const generation=++token;const targets=[view.legacy,view.provenance,view.timeline].filter(Boolean);for(const target of targets)target.replaceChildren(node('p','card-inspect-history-caption','Loading card record…'));
  try{
   await recorder.flush();const data=await api.collectibleCardLegacy(view.deck,Number(view.id.position));
   if(token!==generation||active!==view||!dialog.open)return;
   renderCardLegacy(view.legacy,view.timeline,data,view.provenance);
  }catch{if(token===generation&&active===view&&dialog.open){view.loaded=false;if(collection){for(const target of targets){const retry=node('button','collection-record-retry','Retry card record');retry.type='button';retry.onclick=()=>{if(active===view&&!view.loaded)void loadHistory(view)};target.replaceChildren(node('p','card-inspect-history-caption','Card record unavailable.'),retry)}}else{view.legacy.replaceChildren(node('p','card-inspect-history-caption','Card legacy unavailable. Flip back and retry.'));view.timeline.replaceChildren()}}}
 }
 function open(row,ctx,ownedDeck,navigation=null,moving=false){
  if(!row?.element)return;
  if(['Diamonds','Verd','Afton Down','Boffin'].includes(row.faction))row={...row,name:({14:'Ace',11:'Jack',12:'Queen',13:'King'}[row.rank]||row.name)};hideBubble();const source=row.element;
  const identity=inspectionIdentity({...row,collectorId:source.dataset.collectorId||row.collectorId},ownedDeck);if(!moving){focusCard=source;browse=collection?navigation:null}
  front.replaceChildren(preview(source));const {timeline,legacy,provenance}=renderBack(row,identity.id,identity.deck,ctx?.ownerName,identity.publicOnly);
  active={...identity,timeline,legacy,provenance,loaded:false,crystalArt:source.classList.contains('crystalline-illustrated')?crystallineArtwork(row.rank):null,collectiveFoil:source.classList.contains('collective-foil-appearance')};setCrystalFoil(false);token++;
  title.textContent=row.name+' · '+row.faction;
  toggleFlip(false);dialogDismiss.cancel();setMotion(dialog);if(!dialog.open)dialog.showModal();if(active.collectiveFoil)setCrystalFoil(true);paintNav();if(!moving)close.focus({preventScroll:true});else if(document.activeElement?.disabled)flip.focus({preventScroll:true});
 }
 function refresh(rows,nextContext={},nextDeck=null){
  if(context?.matchId&&context.matchId!==nextContext.matchId){hideBubble(true);closeDialog(true)}
  if(nextContext.inspect===false){hideBubble(true);closeDialog(true)}
  context=nextContext;deck=nextDeck;const next=new Map();
  for(const raw of rows){
   const element=raw.element;if(!element?.isConnected)continue;
   const row={...raw,collectorId:element.dataset.collectorId||raw.collectorId||null};
   const key=String(context.matchId)+':'+String(context.round)+':'+String(row.key)+':'+String(row.rank);
   // Never intercept a legal battle action or an opponent target-selection control.
   if(context.inspect!==false&&!element.hasAttribute('data-action')&&element.tagName==='BUTTON'){
    element.disabled=false;element.type='button';element.dataset.inspectKey=key;
    element.classList.add('collector-inspectable');element.setAttribute('aria-haspopup','dialog');next.set(key,row);
   }else if(element.dataset.inspectKey){delete element.dataset.inspectKey;element.classList.remove('collector-inspectable');element.removeAttribute('aria-haspopup');if(!element.hasAttribute('data-action'))element.disabled=true}
  }
  entries=next;if(selection)position();
  recorder.add(rows.map(row=>({...row,collectorId:row.element?.dataset.collectorId||row.collectorId||null})),nextDeck,nextContext);
 }
 function clickField(e){
  const c=e.target.closest?.('[data-inspect-key]');if(!c||!root.contains(c))return;
  const key=c.dataset.inspectKey;if(!entries.has(key)||c.hasAttribute('data-action'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(selection===key&&!bubble.hidden){hideBubble();return}
  selection=key;position();
 }
 function outside(e){if(!bubble.hidden&&!bubble.contains(e.target)&&!e.target.closest?.('[data-inspect-key]'))hideBubble()}
 function scroll(){if(!bubble.hidden)position()}
 root.addEventListener('click',clickField,true);document.addEventListener('pointerdown',outside,true);window.addEventListener('resize',scroll);window.addEventListener('scroll',scroll,true);
 bubble.onclick=()=>{const row=entries.get(selection);if(row)open(row,context,deck);else hideBubble()};
 close.onclick=()=>closeDialog();
 // The card surface is the visible flip control. The hidden native button is its
 // keyboard/screen-reader equivalent; the history tabs remain independent controls.
 let tapStart=null,dragged=false;
 stage.addEventListener('pointerdown',e=>{tapStart={x:e.clientX,y:e.clientY};dragged=false},{passive:true});
 stage.addEventListener('pointermove',e=>{
  if(tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)>10)dragged=true;
  const card=front.querySelector('.collective-foil-appearance');
  if(!card||flipped||!surfaceMotion()||(e.pointerType==='touch'&&!tapStart))return;
  const rect=stage.getBoundingClientRect(),clamp=n=>Math.max(0,Math.min(100,n));
  if(!rect.width||!rect.height)return;
  collectiveLight.setAngle(clamp((e.clientX-rect.left)/rect.width*100)/50-1,clamp((e.clientY-rect.top)/rect.height*100)/50-1);
 },{passive:true});
 stage.addEventListener('pointerleave',resetCollectiveLight,{passive:true});
 stage.addEventListener('pointerup',e=>{if(collection&&browse&&!flipped&&tapStart){const dx=e.clientX-tapStart.x,dy=e.clientY-tapStart.y;if(Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.4){dragged=true;move(dx<0?1:-1)}}tapStart=null},{passive:true});
 stage.addEventListener('pointercancel',()=>{tapStart=null;dragged=true;resetCollectiveLight()},{passive:true});
 stage.addEventListener('click',e=>{
  if(e.target===flip){toggleFlip(!flipped);return}
  if(dragged||e.target.closest?.('button,a,input,select,textarea,summary,label,[role="button"],[contenteditable="true"]'))return;
  if(collection&&flipped&&e.target.closest?.('.collection-inspect-section'))return;
  if(globalThis.getSelection?.()?.toString())return;
  if(flipped&&back.contains(document.activeElement))flip.focus({preventScroll:true});
  toggleFlip(!flipped);
 });
 dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog()});
 dialog.addEventListener('close',()=>{if(dialog.open)return;dialogDismiss.cancel();setCrystalFoil(false);foilPreview.hidden=true;token++;active=null;browse=null;if(focusCard?.isConnected)focusCard.focus({preventScroll:true});focusCard=null});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closeDialog()}});
 function reset(clearHistory=false){hideBubble(true);closeDialog(true);entries.clear();context=null;deck=null;if(clearHistory)recorder.reset();}
 return {refresh,open,inspectKey(key){const row=entries.get(key);if(row&&row.element?.isConnected&&!row.element.hasAttribute('data-action')){open(row,context,deck);return true}return false},reset,destroy(){reset(true);root.removeEventListener('click',clickField,true);document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',scroll);window.removeEventListener('scroll',scroll,true);dialog.remove();bubble.remove()}};
}
