// Presentation only. Public deployments + authoritative resolution, never hidden hands/targets/CP.
import {bonus,alienBonuses,deployedValue,value,DRONE,DEMON,QUEEN} from './suits-core.mjs';
import {printed,modifiedValue} from './universal-abilities-v1155.mjs';
import {growth,isCrystalCard} from './new-races-v1109.mjs';
import {factionColor} from './battle-ui-v1029.mjs';
import {displayFaction} from './faction-display-v1113.mjs';
import {createCombatNoticeQueue} from './combat-notice-queue-v1235.mjs';

const num=x=>typeof x==='number'&&Number.isFinite(x);
const sum=a=>a.reduce((n,x)=>n+(num(x)?x:0),0);
const rankList=p=>Array.isArray(p?.played)?p.played:[];
const fmt=n=>n>0?'+'+n:String(n??0);
const ordered=(f,rs,os,cfg)=>bonus(f,rs,os,cfg);
export function factionRule(f,cfg={},tier){
 switch(f){
 case 'Diamonds':return 'Lower opening rank than your opponent earns +3.';
 case 'Verd':return '+1 per ascending adjacent pair.';
 case 'Boffin':return '+1 per descending adjacent pair.';
 case 'Afton Down':return cfg.aftonStraight?(cfg.aftonExpanded?'Three consecutive ranks earn +7 in any order; four/five-card straight abilities can earn more.':'Three consecutive printed ranks in any order earn +7.'):'+2 per matching opposing rank, capped at +3.';
 case 'Alien Collective':return tier==='scout'?'Queen and three Drones can unlock extra deployments. Scout has no hive score bonus.':'Drones, Demons and Queen create hive synergy; higher tiers can gain evolution score.';
 case 'Predator':return '+1 per card for every consecutive engagement lost. Deployed Vanguards resist enemy discard effects.';
 case 'Mimics':return 'Copy and exchange units adapt their deployed values. Their effects are included in card values.';
 case 'Crystalline':return 'Retained cards grow by +2 points each round, up to +6; growth is included in card values.';
 default:return 'Read the revealed deployment and final score.';
 }
}
function consecutiveSlots(ranks,points){
 const n=points>=11?5:points===9?4:3;
 for(let start=2;start<=15-n;start++){
  const span=Array.from({length:n},(_,k)=>start+k);
  if(span.every(r=>ranks.includes(r)))return ranks.flatMap((r,k)=>span.includes(r)?[k]:[]);
 }return [];
}
export function contributingSlots(f,ranks,other,points,cfg={}){
 const a=ranks.map(printed),b=other.map(printed);
 if(!(points>0))return [];
 if(f==='Diamonds')return a.length?[0]:[];
 if(f==='Verd'||f==='Boffin'){
  const ids=new Set();for(let i=1;i<a.length;i++)if(ordered(f,[a[i-1],a[i]],[],cfg)>0){ids.add(i-1);ids.add(i)}
  return [...ids];
 }
 if(f==='Afton Down')return cfg.aftonStraight?consecutiveSlots(a,points):a.flatMap((r,i)=>ordered(f,[r],b,cfg)>0?[i]:[]);
 if(f==='Alien Collective'){
  const drones=a.filter(r=>r===DRONE).length,demons=a.filter(r=>r===DEMON).length,queen=a.includes(QUEEN);
  return a.flatMap((r,i)=>(r===DRONE&&(drones>1||queen)||r===DEMON&&demons>=2||r===QUEEN&&drones>0)?[i]:[]);
 }
 if(f==='Predator')return a.map((_,i)=>i);
 return [];
}
const effectTitle=f=>({'Diamonds':'LOWER OPENING RANK','Verd':'ASCENDING PAIRS','Boffin':'DESCENDING PAIRS','Afton Down':'STRAIGHT','Alien Collective':'HIVE / EVOLUTION','Predator':'LOSS STREAK','Mimics':'ADAPTATION','Crystalline':'CRYSTALLINE GROWTH'}[f]||'FACTION BONUS');
function publicBase(p,mode){
 const a=rankList(p);
 if(mode==='tables')return sum(p.cardValues??a.map(r=>r>=20000?r-20000:modifiedValue(r,value)));
 if(mode==='online')return sum(a.map((r,k)=>p.fieldValues?.[k]??(value(r)+Number(Boolean(p.swarmActive)&&printed(r)===DRONE))));
 return sum(a.map((r,k)=>deployedValue(p,r,k)));
}
// A legacy response without a bonus projection remains usable; do not infer unrevealed target or biomass.
export function publicClaritySide(p,opponent,{mode='solo',cfg={},detail=null,score=null,damage=null}={}){
 const ranks=rankList(p),other=rankList(opponent),f=p.faction;
 const base=num(detail?.base)?detail.base:publicBase(p,mode);
 let points=num(detail?.faction)?detail.faction:num(p.clarityBonus)?p.clarityBonus:null;
 if(points===null){
  if(f==='Diamonds'&&!opponent)points=null;
  else if(f==='Alien Collective'){
   if(mode==='tables')points=alienBonuses(ranks,'swarm',0).total;
   else if(mode==='solo'||!['invasion','extinction'].includes(p.alienTier))points=alienBonuses(ranks,p.alienTier??'scout',mode==='solo'?p.biomass??0:0).total;
  }else if(f==='Predator'){if(num(p.lossStreak))points=p.lossStreak*ranks.length;}
  else if(f==='Afton Down'&&mode!=='solo'&&ranks.length>3&&!Object.hasOwn(cfg,'aftonExpanded'))points=null;
  else if(f==='Afton Down'&&!cfg.aftonStraight&&!opponent)points=null;
  else points=ordered(f,ranks,other,cfg);
 }
 const resolved=num(score);
 const total=resolved?score:points===null?base:base+points;
 let slots=contributingSlots(f,ranks,other,points,cfg),title=effectTitle(f),embedded=false,detailText='';
 if(f==='Afton Down'&&!cfg.aftonStraight)title='MATCHING RANKS';
 if(f==='Crystalline'){
  slots=ranks.flatMap((r,k)=>isCrystalCard(printed(r))&&growth(printed(r))>0?[k]:[]);
  embedded=slots.length>0;detailText='Growth is already included in card values.';
 }else if(f==='Mimics'){
  slots=ranks.flatMap((r,k)=>num(p.fieldValues?.[k])&&p.fieldValues[k]!==value(r)?[k]:[]);
  embedded=slots.length>0;detailText='Adapted values are already included in card values.';
 }else if(points>0)detailText=f==='Afton Down'&&cfg.aftonStraight?'Consecutive ranks earned '+fmt(points)+' score.':displayFaction(f)+' earned '+fmt(points)+' faction score.';
 const event=points>0||embedded?{title:embedded?title:title+' '+fmt(points),detail:detailText,key:JSON.stringify([points,slots,embedded?slots.map(k=>ranks[k]):null])}:null;
 return {id:p.id,faction:f,name:displayFaction(f),rule:factionRule(f,cfg,mode==='tables'?'swarm':p.alienTier),base,points,total,resolved,other:resolved&&num(points)?total-base-points:null,damage:num(damage)?damage:null,slots,event};
}
export function duelClarityModel(s,{viewer=0,online=false,result=null,actualDamage=null,scope}={}){
 const mode=online?'online':'solo',cfg=s.cfg??{};
 return {scope:scope+':'+s.round,warp:!!(result?.warp??s.warp),resolved:!!result,intro:s.round===1,own:viewer,opponent:1-viewer,sides:s.players.map((p,i)=>publicClaritySide({...p,id:i},s.players[1-i],{mode,cfg,detail:result?.details?.[i],score:result?.scores?.[i]??null,damage:actualDamage?.[i]??result?.damage?.[i]??null}))};
}
export function tablesClarityModel(m,viewer,scope){
 const resolved=['reveal','finished'].includes(m.phase)&&m.result?.round===m.round,r=resolved?m.result:null;
 const sides=m.players.filter(p=>!p.eliminated||r&&Object.hasOwn(r.scores??{},p.id)).map(p=>{
  const targetId=r?m.targets?.[p.id]:p.id===viewer?m.ownTarget:null;
  const target=m.players.find(x=>x.id===targetId);
  // No enemy target is guessed: Diamonds' target-dependent live bonus stays unknown until declassification.
  const cfg={aftonStraight:true,...(p.played.length===3?{aftonExpanded:false}:p.played.length>3&&num(p.clarityBonus)?{aftonExpanded:true}:{})};
  const detail=r?.scoreDetails?.[p.id];
  return publicClaritySide(p,target,{mode:'tables',cfg,detail,score:r?.scores?.[p.id]??null,damage:r?.damage?.[p.id]??null});
 });
 const opponent=r&&Object.keys(r.scores??{}).length>2?null:m.ownTarget??(m.players.filter(p=>p.id!==viewer&&!p.eliminated).length===1?m.players.find(p=>p.id!==viewer&&!p.eliminated)?.id:null);
 return {scope:scope+':'+m.round,warp:!!(r?.warp??m.warp),resolved:!!r,intro:m.round===1,own:viewer,opponent,sides};
}
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const states=new WeakMap();
function state(root){
 let st=states.get(root);
 if(!st){
  st={scope:null,previous:new Map(),bar:null,model:null,host:null,noticeHost:null,receipt:null,receiptKey:null,receiptHost:null,receiptFallback:[],debriefScope:null,debriefShown:false,debriefTarget:null,debriefOpen:null,motion:()=>true};
  st.queue=createCombatNoticeQueue({change:(data,animate)=>renderNotice(root,st,data,animate),motion:()=>st.motion()});
  states.set(root,st);
 }
 return st;
}
function noticeHost(root,st){
 let lane=st.noticeHost;
 if(!lane){lane=el('div','clarity-notice-lane');st.noticeHost=lane;}
 const parent=st.host&&st.host!==root?st.host:root;
 if(lane.parentElement!==parent){
  const before=parent===root?root.querySelector(':scope > .table-layout,:scope > .stats,:scope > .command-scroll,:scope > .prepare-scroll,:scope > .table-arena'):null;
  if(before)before.before(lane);else parent.append(lane);
 }
 if(parent!==root&&parent.hidden)parent.hidden=false;
 return lane;
}
function renderNotice(root,st,data,animate=false){
 if(!st.model||!data||st.queue?.blocked){
  st.bar?.remove();st.bar=null;st.noticeHost?.remove();if(st.host?.classList.contains('combat-ability-alerts')&&!st.host.dataset.markup&&!st.receipt&&!st.host.querySelector('.table-round-debrief:not([hidden])'))st.host.hidden=true;for(const b of root.querySelectorAll('.clarity-faction-button'))b.setAttribute('aria-expanded','false');return;
 }
 const lane=noticeHost(root,st);
 if(!st.bar){
  st.bar=el('div','clarity-ribbon');st.bar.setAttribute('role','status');st.bar.setAttribute('aria-live','polite');
  const inner=el('div','clarity-ribbon-inner'),pip=el('span','clarity-ribbon-pip','◆'),copy=el('div','clarity-copy'),title=el('b'),detail=el('small'),close=el('button','clarity-close','×');
  close.type='button';close.setAttribute('aria-label','Dismiss notification');
  copy.append(title,detail);inner.append(pip,copy,close);st.bar.append(inner);
 }
 const inner=st.bar.firstElementChild,copy=inner.querySelector('.clarity-copy');
 inner.querySelector('.clarity-close').onclick=e=>{e.stopPropagation();st.queue.dismiss()};
 st.bar.style.setProperty('--clarity-color',data.color??factionColor(data.side.faction));
 copy.firstElementChild.textContent=data.title;copy.lastElementChild.textContent=data.detail;
 if(st.bar.parentElement!==lane)lane.append(st.bar);
 // A repaint reparents the same node and never restarts its running reveal.
 if(animate)revealCombatClarity(inner,[copy],st.motion);
 for(const b of root.querySelectorAll('.clarity-faction-button'))b.setAttribute('aria-expanded',String(!!data.manual&&b.dataset.claritySide===String(data.side.id)));
}
// Called from the existing non-blocking public CP action feed. All text is
// derived from an already public story, not hidden cards, abilities or targets.
export function queueCombatAction(root,scope,story){
 const st=states.get(root);
 if(!st?.model||st.scope!==scope||st.model.resolved||!story)return false;
 const r=story.reaction,source=r??story;
 const side=st.model.sides.find(x=>x.id===source.actor)??st.model.sides.find(x=>x.id===(source.side===0?st.model.own:st.model.opponent));
 const fallback=side??{id:source.side,faction:null};
 const detail=r?[r.trigger,r.targetLabel+' '+r.targetValue,r.outcome].filter(Boolean).join(' · '):[source.detail,source.result].filter(Boolean).join(' · ');
 const title=source.title+(num(source.cost)?' · '+source.cost+' CP':'');
 st.queue.enqueue({side:fallback,color:side?factionColor(side.faction):source.side===0?'#88c9ee':'#eabf8c',title,detail,key:'action:'+JSON.stringify([source.kind,source.actor,source.side,title,detail])});
 return true;
}
function removeReceipt(st){
 if(!st)return;
 st.receipt?.remove();
 if(st.receiptHost?.classList.contains('clarity-resolved-divider')){
  st.receiptHost.classList.remove('clarity-resolved-divider');
  if(!st.receiptHost.childNodes.length)st.receiptHost.append(...st.receiptFallback);
 }
 st.receipt=null;st.receiptKey=null;st.receiptHost=null;st.receiptFallback=[];
}
export function clearCombatClarity(root){const st=states.get(root);st?.queue.clear();if(st)unbindDebrief(st);st?.bar?.remove();st?.noticeHost?.remove();removeReceipt(st);root?.classList.remove('clarity-resolving');states.delete(root)}
// All three surfaces use the same non-blocking gray-square, flash, faction-color and text reveal.
export function revealCombatClarity(inner,content,motion=()=>true){
 if(!inner||!motion()||typeof inner.animate!=='function'||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return false;
 for(const node of [inner,...content])node.getAnimations?.().forEach(a=>a.cancel());
 // Measure the already allocated height: the compact receipt can be shorter than the info bar.
 const size=Math.min(34,Math.max(1,Math.round(inner.getBoundingClientRect().height)));
 const square='inset(0 calc(100% - '+size+'px) 0 0 round 7px)';
 // Two gentle breathing pulses, then a gradual faction ignition and smooth extension.
 // The 1.6s cadence stays fixed; long eased ramps replace the abrupt flashes.
 const gray='#393b41',glow='#747780',lit='var(--clarity-color)';
 const soft='cubic-bezier(0.42,0,0.58,1)',neutralEdge='#555861',glowEdge='#9396a0';
 const frame=(offset,background,borderColor,color,boxShadow='none',easing=soft)=>({clipPath:square,background,borderColor,color,boxShadow,offset,easing});
 const rest=t=>frame(t,gray,neutralEdge,'#a8aab2');
 const pulse=t=>frame(t,glow,glowEdge,'#d5d7dc','inset 0 0 12px rgba(255,255,255,.12)');
 const faction=t=>frame(t,lit,lit,'#f0f0f2','inset 0 0 12px rgba(255,255,255,.13)',t===.7875?'cubic-bezier(0.18,0.8,0.2,1)':soft);
 inner.animate([
  rest(0),rest(.04),pulse(.145),pulse(.175),rest(.285),rest(.335),
  pulse(.44),pulse(.47),rest(.58),rest(.62),faction(.72),faction(.7875),
  {clipPath:'inset(0 0 0 0 round 7px)',background:'color-mix(in srgb, var(--clarity-color) 15%, #161719)',borderColor:'color-mix(in srgb,var(--clarity-color) 75%,#37383c)',color:lit,boxShadow:'none',offset:1}
 ],{duration:1600,easing:'linear'});
 for(const node of content)node.animate?.([{opacity:0,offset:0},{opacity:0,offset:.82,easing:soft},{opacity:1,offset:1}],{duration:1600,easing:'linear'});
 return true;
}
function infoGlyph(){const glyph=el('span','clarity-info');glyph.setAttribute('aria-hidden','true');return glyph;}
function buttonFor(side,st,render,extra=''){
 const b=el('button','clarity-faction-button '+extra);b.type='button';b.setAttribute('aria-label','Inspect '+side.name+' faction bonus');b.setAttribute('aria-expanded',String(!!st.queue.active?.manual&&st.queue.active.side.id===side.id));
 b.onclick=e=>{e.stopPropagation();st.queue.inspect({side,key:'intel:'+side.id,title:side.name.toUpperCase()+' · FACTION BONUS',detail:side.rule})};
 return b;
}
function receiptText(side){return num(side.points)&&num(side.other)?side.base+(side.points?' '+fmt(side.points):' +0')+(side.other?' '+fmt(side.other):''):String(side.total)}
export function syncCombatClarity(root,model,{host=null,seat,divider=null,motion=()=>true}={}){
 if(!root||!model)return;
 const st=state(root),newScope=st.scope!==model.scope,enteringResolve=model.resolved&&(newScope||!st.model?.resolved);root.classList.toggle('clarity-resolving',model.resolved);
 st.model=model;st.motion=motion;st.host=host??root;
 if(newScope){st.scope=model.scope;st.previous.clear();st.queue.reset(model.scope);removeReceipt(st)}
 if(enteringResolve){st.queue.reset(null);st.queue.reset(model.scope)}
 if(!model.resolved&&st.debriefTarget){unbindDebrief(st);st.debriefScope=null}
 st.queue.block(!!root.querySelector('.round-banner'));
 const render=()=>renderNotice(root,st,st.queue.active,false);
 const activeEvents=[];
 for(const side of model.sides){
  const current=side.event?.key??null,previous=st.previous.get(side.id);
  if(current&&current!==previous)activeEvents.push(side);
  st.previous.set(side.id,current);
  const nodes=seat(side.id);if(!nodes)continue;
  const {stat,field}=nodes;const name=stat?.querySelector('.v11-hud-name>b');
  if(name){
   let btn=name.querySelector('.clarity-faction-button');
   const fresh=buttonFor(side,st,render);fresh.dataset.claritySide=String(side.id);
   if(!btn){while(name.firstChild)fresh.append(name.firstChild);fresh.append(infoGlyph());name.append(fresh)}else{btn.onclick=fresh.onclick;btn.setAttribute('aria-expanded',fresh.getAttribute('aria-expanded'))}
  }
  const sideLabel=stat?.querySelector('.v11-side');if(sideLabel&&root.classList.contains('table-battle')){let b=sideLabel.querySelector('.clarity-background-info');if(!b){b=buttonFor(side,st,render,'clarity-background-info');b.dataset.claritySide=String(side.id);b.append(infoGlyph());sideLabel.append(b)}else b.onclick=buttonFor(side,st,render).onclick;}
  const hud=stat?.querySelector('.v11-deployed');
  if(hud){hud.querySelector('b').textContent=String(side.total);const caption=hud.querySelector('small');caption.textContent=side.resolved?'FINAL SCORE':side.points===null?'CARD VALUE':side.points>0?fmt(side.points)+' INCLUDED':'VISIBLE SCORE';hud.title=side.resolved?'Final score: '+receiptText(side):'Card value '+side.base+(side.points===null?' · faction bonus not yet public':' · faction bonus '+fmt(side.points)+'; concealed effects resolve later')}
  if(field){const cards=Array.from(field.children);cards.forEach((node,i)=>{
   const c=node.matches('.card:not(.slot)')?node:node.querySelector('.card');if(!c)return;
   c.classList.toggle('clarity-earned',side.slots.includes(i));c.style.setProperty('--clarity-color',factionColor(side.faction));
  })}
 }
 if(!model.resolved&&newScope&&model.intro&&!activeEvents.length&&model.sides.length>1){const side=model.sides.find(x=>x.id===model.opponent);if(side)st.queue.enqueue({side,title:side.name.toUpperCase()+' · FACTION BONUS',detail:side.rule,key:'intro:'+side.id});}
 if(!model.resolved)for(const side of activeEvents)st.queue.enqueue({side,...side.event,key:'bonus:'+side.id+':'+side.event.key,coalesce:'bonus:'+side.id});
 // Resolve in the existing center divider, or show the local receipt in a multi-seat Tables notice.
 // A receipt is keyed to the actual result and reused across repaints; it never starts a new gameplay timer.
 const a=model.sides.find(x=>x.id===model.own),b=model.sides.find(x=>x.id===model.opponent);
 const duel=!!(divider&&a?.resolved&&b?.resolved),resultHost=duel?divider:st.host;
 if(model.resolved&&a?.resolved){
  const key=JSON.stringify([model.scope,duel,model.warp,a.total,a.base,a.points,a.other,a.damage,b?.total,b?.base,b?.points,b?.other,b?.damage]);
  const fresh=key!==st.receiptKey||!st.receipt;
  if(fresh){
   removeReceipt(st);
   const wrap=el('div','clarity-receipt'+(duel?'':' clarity-receipt-own'));wrap.setAttribute('role','status');wrap.setAttribute('aria-label','Round result');
   const winner=duel&&a.total!==b.total&&((a.total<b.total)!==model.warp)?b:a;
   wrap.style.setProperty('--clarity-color',factionColor(winner.faction));
   const makeSide=(x,label)=>{const n=el('span','clarity-receipt-side');n.style.color=factionColor(x.faction);const total=el('span','clarity-receipt-total');total.append(el('small','',''+label),el('b','',String(x.total)));const math=el('small','clarity-receipt-math',num(x.points)&&num(x.other)?x.base+' cards · '+fmt(x.points)+' faction'+(x.other?' · '+fmt(x.other)+' other':''):'Final score');n.append(total,math);return n;};
   const damage=el('span','clarity-receipt-damage',[a.damage?('YOU −'+a.damage+' HP'):'',duel&&b.damage?('ENEMY −'+b.damage+' HP'):''].filter(Boolean).join(' · ')||'NO DAMAGE');
   if(model.warp)damage.prepend(el('small','','LOW SCORE WINS · '));
   if(duel)wrap.append(makeSide(b,'ENEMY'),damage,makeSide(a,'YOU'));else wrap.append(el('span','clarity-receipt-label','YOUR ROUND RESULT'),makeSide(a,'YOU'),damage);
   st.receipt=wrap;st.receiptKey=key;
  }
  if(st.receipt.parentElement!==resultHost){
   st.receiptHost=resultHost;
   if(duel){
    const medals=resultHost.querySelector('.medal-toast'),report=resultHost.querySelector('.table-round-debrief');
    st.receiptFallback=[...resultHost.childNodes].filter(n=>n!==medals&&n!==report&&n!==st.receipt);
    resultHost.replaceChildren(st.receipt);if(medals)resultHost.append(medals);if(report)resultHost.append(report);
    resultHost.classList.add('clarity-resolved-divider');
   }else{
    st.receiptFallback=[];resultHost.append(st.receipt);
   }
  }
  // Tables refreshes its CP notice visibility every snapshot; keep a settled receipt visible.
  if(!duel&&resultHost.hidden)resultHost.hidden=false;
  if(fresh)revealCombatClarity(st.receipt,[...st.receipt.children],motion);
 }else if(st.receipt)removeReceipt(st);
 render();
}

// The existing result receipt doubles as the access point to the debrief.
function unbindDebrief(st){
 const target=st.debriefTarget;
 if(target){target.onclick=null;target.onkeydown=null;target.removeAttribute('tabindex');target.removeAttribute('aria-haspopup');target.removeAttribute('aria-label');target.removeAttribute('role');}
 st.debriefTarget=null;st.debriefOpen=null;
}
export function mountClarityResolveControls(root,{details,fallback=null}={}){
 const st=states.get(root);if(!st?.model?.resolved||!details)return false;
 const target=st.receipt??fallback;if(!target)return false;
 const scope=st.scope;
 if(st.debriefTarget!==target){unbindDebrief(st);st.debriefTarget=target;}
 st.debriefOpen=details;
 const valid=()=>states.get(root)===st&&st.scope===scope&&st.model.resolved&&st.debriefTarget?.isConnected;
 const open=()=>{if(valid()){st.debriefShown=true;st.debriefOpen?.()}};
 target.setAttribute('role','button');target.tabIndex=0;target.setAttribute('aria-label','Open engagement debrief');target.setAttribute('aria-haspopup','dialog');
 target.onclick=open;target.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
 if(st.debriefScope!==scope){
  st.debriefScope=scope;st.debriefShown=false;
  const animations=[...(st.receipt?.getAnimations?.({subtree:true})??[]),...Array.from(root.querySelectorAll('.table-damage-impact')).flatMap(n=>n.getAnimations?.()??[])];
  Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(valid()&&!st.debriefShown)open()});
 }
 return true;
}
