import {resultHero,resultSeats,resultDisclosure,resultProgress,onlineRewardMarkup,animateResultXP} from './match-results-v1245.mjs?v=1245';
import {tablesClarityModel,syncCombatClarity,clearCombatClarity,queueCombatAction,mountClarityResolveControls} from './combat-clarity-v1234.mjs?v=1241-resolve';
import {syncPlatformBattle,destroyPlatformBattle} from './platform-battlefield-v1223.mjs?v=1224';
import {factionColor,factionStyle,phaseTracker} from './battle-ui-v1029.mjs';
import {physicalCardFromSnapshot} from './physical-card-legacy-v1236.mjs';
import {physicalCoordinates} from './universal-abilities-v1155.mjs';
import {humanCard,deckForFaction,collectibleIdentity} from './diamonds-collector-v1165.mjs?v=1201';
import {mountCardInspector} from './card-inspector-v1167.mjs?v=1223';
import {selectionHaptic} from './selection-haptic-v110-09.mjs';
import {installCardEffects} from './card-sfx-v1111.mjs';

import {hudHead,layoutBattle} from './suits-live-v1115.mjs?v=1210';
import {healthMeter,updateHealthMeter,teamClass} from './match-hud-v1016.mjs';
import {displayFaction} from './faction-display-v1113.mjs';
import {alienCard,collectiveMatchAppearance} from './battle-cards-v1150.mjs?v=1201';
import {raceCard,animateCrystallineGrowth} from './crystalline-cards-v1191.mjs?v=1201';
import {commandChoice,commandFooter} from './battle-command-ui.mjs?v=1150';
import {value,label as cardLabel} from './suits-core.mjs?v=1215';
import {createPublicActionFeed,createActionQueue} from './combat-action-feed-v1205.mjs?v=1234-polish';
import {statusRowsMarkup,statusRecapMarkup,createStatusTracker} from './combat-status-v1206.mjs?v=1215';
import {combatAlerts,alertsMarkup,pendingAlert} from './combat-ability-alert-v1162.mjs?v=1210';
import {printed,tagged,originFaction,cardNote,modifiedValue,discardChoices} from './universal-abilities-v1155.mjs?v=1156';
export const TABLES_UI_BUILD='1.2.48';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
const txt=(n,v)=>{if(n.textContent!==String(v))n.textContent=v};
const pref=key=>{try{return localStorage.getItem('suits.ui.'+key)!=='off'}catch{return true}};
const drawTitle=m=>{const participants=Object.keys(m.result?.scores??m.history?.at(-1)?.scores??{});const final=m.players.filter(p=>participants.length?participants.includes(p.id):m.players.length===2);return final.length>=2&&final.every(p=>p.life===0)?(final.length===2?'Double knockout':'Simultaneous knockout'):'Draw'};
const motion=()=>pref('motion')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
const rankLabel=r=>({11:'J',12:'Q',13:'K',14:'A'}[r]||String(r));
export function tableFocusTarget(match,me,opponents){
 if(me.eliminated||!['targeting','combat','reaction','reveal'].includes(match.phase)||!me.targetLocked||opponents.length<2)return null;
 return opponents.some(p=>p.id===match.ownTarget)?match.ownTarget:null;
}
const makeButton=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
function renderCard(rank,faction,extra='',deck=null){if(tagged(rank)){const c=renderCard(printed(rank),originFaction(rank,faction),extra,deck?.faction===originFaction(rank,faction)?deck:null);const note=cardNote(rank);if(note)c.append(el('small','universal-card-note',modifiedValue(rank,value)+' · '+note));return c}const t=document.createElement('template');if(rank>=20000){const c=el('button','card table-rank '+extra,'');c.disabled=true;c.style.background='#234632';c.style.color='#c8f4cf';c.append(el('strong','',String(rank-20000)),el('small','','FUSED'));return c}t.innerHTML=alienCard(rank,'','table-rank '+extra,deck)||(faction==='Crystalline'&&rank>=400?raceCard(rank,'','table-rank '+extra,deck?.card_position,collectibleIdentity(rank,deck)):humanCard(rank,faction,'','table-rank '+extra,deck));return t.content.firstElementChild}
function flight(card,slot){
 if(!motion()||!card?.animate||!slot)return null;
 const a=card.getBoundingClientRect(),b=slot.getBoundingClientRect();
 if(!a.width||!b.width)return null;
 const ghost=card.cloneNode(true);ghost.disabled=true;ghost.classList.add('table-flight');
 Object.assign(ghost.style,{position:'fixed',left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px',margin:'0',zIndex:'99',pointerEvents:'none',transformOrigin:'top left'});
 document.body.append(ghost);
 const animation=ghost.animate([{transform:'translate(0,0) scale(1,1)'},{transform:'translate('+(b.left-a.left)+'px,'+(b.top-a.top)+'px) scale('+b.width/a.width+')'}],{duration:250,easing:'cubic-bezier(.22,.75,.22,1)',fill:'forwards'});
 return {ghost,animation,remove(){animation.cancel();ghost.remove()},settle(destination){const finish=()=>{destination?.classList.remove('arriving-card');ghost.remove();animation.cancel()};destination?.classList.add('arriving-card');animation.finished.then(finish,finish)},async rollback(){try{animation.reverse();await animation.finished}catch{}finally{ghost.remove();animation.cancel()}}};
}
export function mountTableBattlefield(root,{rankName=name=>name,send,clock,fogTemplate,openRules,reward=async()=>null,progression=async()=>null,progressionBefore=null,advisorEnabled=()=>true,advisorPending=()=>false,toggleAdvisor=null,diamondDeck=null,publicAppearance=null,historyApi=null}){
 const card=(r,f,extra='',own=true)=>renderCard(r,f,extra,physicalCoordinates(r)?physicalCardFromSnapshot(diamondDeck,r,current?.match?.players?.findIndex(p=>p.id===current.me)):own?(f==='Alien Collective'?collectiveMatchAppearance(tagged(r)?printed(r):r,diamondDeck):deckForFaction(diamondDeck,f,tagged(r)?printed(r):r)):null);
 const effects=installCardEffects({storage:localStorage});
 const board=el('section','table-battle career-battle');const cardInspector=mountCardInspector({root:board,api:historyApi,motion});
 const head=el('header','table-top'),label=el('div','table-heading'),brand=el('small','','SUITS // TABLES · '+TABLES_UI_BUILD),title=el('strong','table-title');
 label.append(brand,title);
 const drawer=document.createElement('dialog');drawer.className='table-drawer';
 const drawerBody=el('div','table-drawer-body'),close=makeButton('Return to battle',()=>drawer.close(),'primary');
 const rulesButton=makeButton('TABLES RULES',()=>{drawer.close();openRules?.()},'table-rules-button');rulesButton.setAttribute('aria-haspopup','dialog');drawer.append(rulesButton,drawerBody,close);
 const menu=makeButton('☰',()=>{drawMenu();drawer.showModal()},'table-menu');menu.setAttribute('aria-label','Table menu, rules and host controls');
 head.append(label,menu);
 const phasebar=el('div','table-phasebar'),round=el('small'),phase=el('strong'),timer=el('strong','table-clock');timer.id='match-clock';phasebar.append(round,phase);const duelClock=el('div','shared-phase-clock table-duel-clock'),clockLabel=el('span','','COMBAT');duelClock.append(clockLabel,timer);
 const stages=el('div','table-stages career-stages');
 const fog=el('div','table-fog-inline'),arena=el('div','table-arena'),opponents=el('div','table-opponents'),center=el('div','table-center','SUITS'),own=el('div','table-own');
 const targetPrompt=el('div','table-target-prompt'),targetHeading=el('strong'),targetHint=el('small'),focusZone=el('div','table-focus-zone'),focusTitle=el('div','table-focus-title');
 targetPrompt.append(targetHeading,targetHint);targetPrompt.setAttribute('aria-live','polite');targetPrompt.hidden=true;focusZone.append(focusTitle);focusZone.hidden=true;
 const status=el('div','table-status'),debrief=el('div','table-round-debrief'),hand=el('div','table-hand-fixed'),actions=el('div','table-actions');
 const duel=el('div','table-layout duel-layout'),backgroundSeats=el('div','table-background-seats'),duelArena=el('div','panel arena v11-zoned'),enemyZone=el('section','arena-side'),enemyHeader=el('div','zone-head'),enemyHidden=el('small'),ownZone=el('section','arena-side'),divider=el('div','arena-divider v11-intel-rail'),handPanel=el('div','panel hand'),handTitle=el('h2');enemyHeader.append(el('h2','','Enemy deployment'),enemyHidden);enemyZone.append(enemyHeader);ownZone.append(el('h2','','Your deployment'));divider.append(el('span','','ENGAGEMENT'));duelArena.append(enemyZone,divider,ownZone);handPanel.append(handTitle);duel.hidden=true;
 const commandBody=el('div','table-command-body career-command');commandBody.hidden=true;const summary=el('div','table-match-summary match-summary result-screen');summary.hidden=true;fog.setAttribute('role','status');fog.setAttribute('aria-live','polite');
 arena.append(center,targetPrompt,opponents,focusZone);
 const debriefDialog=el('dialog','table-engagement-debrief table-drawer'),debriefClock=el('p','table-debrief-clock','Next engagement begins automatically');debriefClock.id='table-debrief-clock';
 debriefDialog.setAttribute('aria-label','Engagement debrief');debriefDialog.append(el('h2','','ENGAGEMENT DEBRIEF'),debrief,debriefClock,makeButton('Back to battlefield',()=>debriefDialog.close(),'primary'));
 const collectPublicActions=createPublicActionFeed({includeActor:true}),actionQueue=createActionQueue({motion,accent:()=>ownPlayer()?factionColor(ownPlayer().faction):null,publish:(scope,story)=>queueCombatAction(board,scope,story)}),trackCpStatuses=createStatusTracker(),abilityNotice=el('div','combat-ability-alerts');board.append(head,phasebar,stages,duelClock,fog,abilityNotice,arena,own,status,hand,duel,actions,commandBody,summary,drawer,debriefDialog);root.replaceChildren(board);
 const intelSummary=el('div','table-intel-summary');intelSummary.hidden=true;
 const players=new Map(),handCards=new Map();
 let current=null,pending=null,selection=null,seenRound=0,seenResult=null,dead=false,locked=false,shopChoice=null,boostRank=null,commandKey='',summaryKey='',otherRank=null,reactionKey='',focusedId=null,seenAbilities=new Set();
 const screenName=id=>current?.seats.find(x=>x.player===id)?.name||'Commander';
 const name=id=>rankName(screenName(id));
 const rankText=id=>{const display=name(id),raw=screenName(id);return display.startsWith(raw)?display.slice(raw.length).trim():display};
 const ownPlayer=()=>current.match.players.find(x=>x.id===current.me);
 function createSeat(p,isMe){
  const node=el('article','table-seat'+(isMe?' own-seat':'')),meta=el('div','panel stat v11-stat '+teamClass(!isMe)),who=el('div'),hp=el('span'),track=el('div'),field=el('div','table-field cards'),note=el('small','seat-note');
  node.style.setProperty('--team',factionColor(p.faction));meta.style.cssText=factionStyle(p.faction);
  meta.innerHTML=hudHead({side:isMe?'YOU':screenName(p.id),faction:displayFaction(p.faction),factionKey:p.faction,name:isMe?name(p.id):rankText(p.id),base:0,adviceId:isMe?'table-duel-advice':null});
  const row=el('div','row v11-vitals'),life=el('span','hp'),cp=el('span','cp-value');life.append(hp,el('small','',' / '+current.match.startingHp+' HP'));track.innerHTML=healthMeter(p.life,current.match.startingHp);const bar=track.firstElementChild,fill=bar.firstElementChild;row.append(life,bar,cp);const economy=el('div','economy'),abilities=el('div','abilities');meta.append(row,economy,abilities,note);
  const slots=Array.from({length:3},()=>{const e=el('div','table-slot slot','—');field.append(e);return e});
  const choose=()=>{const m=current.match,me=ownPlayer();if(!isMe&&m.phase==='targeting'&&!me.eliminated&&!me.targetLocked&&!m.players.find(x=>x.id===p.id)?.eliminated&&!locked){selection=p.id;selectionHaptic(pref('haptics'));update(current)}};
  const targetButton=makeButton('',e=>{e.stopPropagation();choose()},'table-target-button'),reticle=el('span','table-target-reticle'),targetLabel=el('span','','TARGET');reticle.setAttribute('aria-hidden','true');targetButton.append(reticle,targetLabel);targetButton.hidden=true;
  if(isMe)node.append(field,meta);else node.append(meta,field,targetButton);
  node.onclick=choose;
  (isMe?own:opponents).append(node);
  if(!isMe)meta.classList.add('table-opponent-hud');
  const item={node,meta,who,hp,cp,fill,field,slots,note,economy,abilities,targetButton,targetLabel,lastHp:null,ranks:[null,null,null]};players.set(p.id,item);return item;
 }
 function placeBattle(s,showOpp,alerts){
  const m=s.match,me=ownPlayer(),nextFocus=tableFocusTarget(m,me,showOpp);
  const op=nextFocus?showOpp.find(p=>p.id===nextFocus):showOpp[0],useDuel=!me.eliminated&&(showOpp.length===1||!!nextFocus)&&m.phase!=='finished'&&m.phase!=='command'&&(m.phase!=='reaction'||!m.ownReaction);
  const changed=focusedId!==nextFocus;
  const moving=changed?players.get(nextFocus??focusedId)?.node:null,from=moving?.getBoundingClientRect();
  board.dataset.focus=nextFocus?'true':'false';
  focusZone.hidden=!nextFocus||useDuel;
  targetPrompt.hidden=useDuel||m.phase!=='targeting'||me.eliminated||!!nextFocus;
  txt(targetHeading,me.targetLocked?'TARGET LOCKED':selection?'TARGET SELECTED':'CHOOSE YOUR TARGET');
  txt(targetHint,me.targetLocked?'Waiting for the other players':selection?'Confirm '+screenName(selection)+' below':'Tap any opponent around the table');
  board.dataset.unified=String(useDuel);hand.classList.toggle('cards',useDuel);duel.hidden=!useDuel;arena.hidden=useDuel;own.hidden=useDuel;status.hidden=useDuel;
  if(useDuel){
   const a=players.get(s.me),b=players.get(op.id);
   // Keep only the focused matchup in the actual PvP arena. Other seats are
   // reduced to a compact live scoreboard rather than consuming card-row height.
   backgroundSeats.hidden=!nextFocus;
   if(nextFocus){
    const rest=showOpp.filter(p=>p.id!==op.id);
    for(const p of rest){const seat=players.get(p.id);if(seat.meta.parentElement!==seat.node||seat.field.parentElement!==seat.node)seat.node.prepend(seat.meta,seat.field);if(seat.node.parentElement!==backgroundSeats)backgroundSeats.append(seat.node)}
    for(const node of Array.from(backgroundSeats.children))if(!rest.some(p=>players.get(p.id).node===node))opponents.append(node);
    backgroundSeats.style.setProperty('--background-count',Math.max(1,rest.length));
   }
   if(backgroundSeats.parentElement!==duel)duel.prepend(backgroundSeats);
   for(const seat of players.values())seat.meta.classList.remove('table-locked-hud');b.meta.classList.toggle('table-locked-hud',!!nextFocus);
   // Preserve mounted field nodes, so in-flight animations and card listeners survive layout changes.
   if(b.meta.parentElement!==duel)duel.prepend(b.meta);if(nextFocus&&duel.firstElementChild!==backgroundSeats)duel.prepend(backgroundSeats);
   if(b.field.parentElement!==enemyZone)enemyZone.append(b.field);
   if(a.field.parentElement!==ownZone)ownZone.append(a.field);
   if(a.meta.parentElement!==duel)duel.append(a.meta);
   if(hand.parentElement!==handPanel)handPanel.append(hand);
   if(duelArena.parentElement!==duel)duel.insertBefore(duelArena,a.meta);
   if(handPanel.parentElement!==duel)duel.append(handPanel);
   // The optional report belongs to the shared status lane, not a card row.
   txt(enemyHeader.querySelector('h2'),nextFocus?screenName(op.id):'Enemy deployment');txt(enemyHidden,nextFocus?'TARGET LOCKED':Number.isInteger(op.handCount)?op.handCount+' cards hidden':op.cardsLeft+' cards remaining');
   const prompt=alerts.find(x=>x.prompt)?.prompt||'';txt(handTitle,(prompt.startsWith('DEPLOY A DIFFERENT')?'DEPLOY A DIFFERENT CARD':prompt||'Your hand')+' · '+m.ownHand.length+' cards');handTitle.classList.toggle('combat-ability-action',!!prompt);
   for(const [seat,p] of [[a,me],[b,op]]){seat.field.style.setProperty('--v11-count',seat.slots.length);seat.meta.querySelector('.v11-advice')?.removeAttribute('hidden')}
   hand.style.setProperty('--v11-count',Math.max(1,m.ownHand.length));
   const advice=a.meta.querySelector('#table-duel-advice');if(advice)advice.closest('.v11-advice').hidden=!advisorEnabled();if(advice&&advisorEnabled())txt(advice,m.phase==='reveal'?'Review your engagement result.':m.turn===s.me?'Choose a card to deploy. Consider your faction bonus.':(m.engagementReady?'Your deployments are complete.':m.turn?name(m.turn)+' is deploying.':'Waiting for target locks.'));
   layoutBattle(duel);for(const seat of [a,b])seat.field.style.setProperty('--v11-count',nextFocus?Math.max(a.slots.length,b.slots.length):seat.slots.length);
   if(timer.parentElement!==duelClock)duelClock.append(timer);duelClock.hidden=false;
  }else{
   if(timer.parentElement!==phasebar)phasebar.append(timer);duelClock.hidden=true;
   for(const [id,seat] of players){
    seat.meta.classList.remove('table-locked-hud');
    if(id===s.me){if(seat.field.parentElement!==seat.node||seat.meta.parentElement!==seat.node)seat.node.append(seat.field,seat.meta)}
    else{
     if(seat.meta.parentElement!==seat.node||seat.field.parentElement!==seat.node)seat.node.prepend(seat.meta,seat.field);
     const parent=id===nextFocus?focusZone:opponents;if(seat.node.parentElement!==parent)parent.append(seat.node);
    }
   }
   // Keep seating order deterministic, even after a focused enemy rejoins the table.
   const order=m.players.filter(p=>p.id!==s.me&&p.id!==nextFocus).map(p=>players.get(p.id).node);
   for(let i=0;i<order.length;i++)if(opponents.children[i]!==order[i])opponents.insertBefore(order[i],opponents.children[i]||null);
   opponents.dataset.count=String(showOpp.length-(nextFocus?1:0));
   txt(focusTitle,nextFocus?'TARGET LOCKED · '+screenName(nextFocus):'');
   if(hand.parentElement!==board)board.insertBefore(hand,duel);
   // Keep the report out of both focused and multi-seat arenas.
  }
  focusedId=nextFocus;
  if(changed&&motion()&&moving?.animate&&from?.width&&from?.height&&!useDuel){
   const to=moving.getBoundingClientRect();
   if(to.width&&to.height)moving.animate([{transformOrigin:'top left',transform:'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px)',zIndex:4},{transformOrigin:'top left',transform:'none',zIndex:4}],{duration:340,easing:'cubic-bezier(.22,.75,.22,1)'});
  }
  for(const p of m.players){
   const seat=players.get(p.id),isMe=p.id===s.me,handCount=isMe?m.ownHand.length:p.handCount,deckCount=isMe?(p.deckCount??Math.max(0,p.cardsLeft-handCount)):p.deckCount,discardCount=isMe?m.ownDiscard?.length:p.discardCount;
   const key=JSON.stringify([handCount,deckCount,discardCount,p.cardsLeft]);if(seat.economy.dataset.key!==key){
    seat.economy.dataset.key=key;seat.economy.replaceChildren();
    const add=(label,num)=>{const span=el('span','',label+' ');span.append(el('b','',String(num)));seat.economy.append(span)};
    if(Number.isInteger(handCount)&&Number.isInteger(deckCount)){add('HAND',handCount);add('DECK',deckCount)}else add('REMAINING',p.cardsLeft);
    if(Number.isInteger(discardCount)){const btn=makeButton('DISCARD '+discardCount,()=>{if(isMe)showDiscard(current.match.ownDiscard||[],p.faction)},'pile-btn');btn.disabled=!isMe;seat.economy.append(btn)}
   }
   const ability=(m.ownAbilities||[]).find(x=>x.id===p.ability)?.name??p.ability?.replaceAll('-',' ')??'';
   txt(seat.abilities,isMe?ability:'');seat.note.hidden=useDuel;if(isMe&&!useDuel){const advice=seat.meta.querySelector('.v11-advice');if(advice)advice.hidden=true}
  }
 }
 function showDiscard(ranks,faction){const d=document.createElement('dialog');d.className='table-drawer';d.append(el('h2','','Your discard pile'));const row=el('div','cards');for(const r of ranks)row.append(card(r,faction));d.append(row,makeButton('Close',()=>d.close(),'primary'));board.append(d);d.addEventListener('close',()=>d.remove());d.showModal()}
 function drawMenu(){
  if(!current)return;const s=current,m=s.match;
  drawerBody.replaceChildren(el('h2','','Table command'),el('p','',s.room.name+' · '+(s.room.host===s.me?'You are host':'Host: '+name(s.room.host))));
  for(const p of m.players){const seat=s.seats.find(x=>x.player===p.id);drawerBody.append(el('p','',name(p.id)+' · '+(p.eliminated?'Spectating':seat?.active?'Connected':'Inactive · auto-play')))}
  if(toggleAdvisor){const toggle=makeButton('STRATOS Tactical Advisor · '+(advisorEnabled()?'On':'Off'),async()=>{await toggleAdvisor();if(drawer.open)drawMenu()},'table-rules-button');toggle.disabled=advisorPending();toggle.setAttribute('aria-pressed',String(advisorEnabled()));drawerBody.append(toggle)}drawerBody.append(el('small','','Invites, removals and match settings are locked during combat.'));if(m.result){const log=el('div','table-reveal-list');log.append(el('h3','','Damage report'));for(const a of m.result.attacks)log.append(el('small','',name(a.from)+' → '+name(a.to)+' · '+a.damage+' raw damage'));drawerBody.append(log)}
 }
 function showResult(m){
  const r=m.result;if(!r)return;
  const key=m.id+':'+r.round;if(seenResult===key)return;seenResult=key;
  effects.debrief(r.round);
  // Impact belongs to the damaged seat, not a crossing line over the battlefield.
  for(const p of r.players){
   const seat=players.get(p.id),damage=r.damage[p.id]||0;if(!damage||!seat||m.phase!=='reveal')continue;
   const impact=el('span','table-damage-impact','−'+damage+' HP');impact.setAttribute('aria-hidden','true');seat.meta.append(impact);
   if(motion()&&seat.meta.animate){
    seat.meta.animate([{boxShadow:'inset 0 0 18px #e85b68a0,0 0 12px #e85b68'},{boxShadow:'none'}],{duration:700,easing:'ease-out'});
    impact.animate([{opacity:0,transform:'translate(-50%,8px) scale(.86)'},{opacity:1,transform:'translate(-50%,-3px) scale(1.08)',offset:.16},{opacity:1,transform:'translate(-50%,-14px)',offset:.65},{opacity:0,transform:'translate(-50%,-26px)'}],{duration:1350,fill:'forwards'});
   }
   setTimeout(()=>impact.remove(),1450);
  }
  // All attacks remain auditable, including blocked attacks and damage absorbed by fog.
  const details=el('details','table-damage-report'),summary=el('summary','','ENGAGEMENT '+r.round+' · DAMAGE REPORT'+(r.warp?' · LOW SCORE WINS':'')),list=el('div','table-reveal-list');details.open=true;details.append(summary,list);debrief.replaceChildren(details);
  for(const p of r.players.filter(p=>Object.hasOwn(r.scores,p.id))){const row=el('div','table-debrief-row'),who=el('b','',name(p.id)),score=el('span','',r.scores[p.id]+' SCORE'+(r.scoreDetails?.[p.id]?' · '+r.scoreDetails[p.id].base+' cards + '+r.scoreDetails[p.id].faction+' faction + '+r.scoreDetails[p.id].upgrade+' CP':'')),damage=el('span','',r.damage[p.id]?'−'+r.damage[p.id]+' HP':'0 HP LOST');who.style.color=factionColor(m.players.find(x=>x.id===p.id).faction);row.append(who,score,damage);list.append(row)}
  for(const a of r.attacks)list.append(el('small','',name(a.from)+' → '+name(a.to)+' · '+a.damage+' raw damage'));
  debrief.hidden=false;
 }
 function update(s){
  if(dead)return;const old=current?.match,m=s.match;current=s;const me=ownPlayer(),host=s.room.host===s.me;const alerts=['combat','reaction'].includes(m.phase)?combatAlerts((m.abilityEvents||[]).filter(e=>e.round===m.round),s.me,{label:cardLabel,replace:m.phase==='combat'&&!me.eliminated&&me.played.length<(me.limit??3)&&m.ownHand.length>0,opponentReplace:m.phase==='combat'&&m.players.some(p=>p.id!==s.me&&!p.eliminated&&p.played.length<(p.limit??3)),turn:m.turn===s.me}):[];if(m.phase==='reaction'&&['boomerang','annex'].includes(m.ownReaction?.kind))alerts.push(pendingAlert(m.ownReaction.kind,true));const cp=m.phase!=='finished'&&Array.isArray(m.cpStatuses)?statusRowsMarkup(m.cpStatuses,{opponentName:screenName,fresh:trackCpStatuses(s.room.id??s.room.code??'table',m.round,m.cpStatuses)}):'';const markup=cp+alertsMarkup(Array.isArray(m.cpStatuses)?alerts.filter(x=>!x.prompt&&/ACTIVATING/.test(x.title)):alerts);if(abilityNotice.dataset.markup!==markup){const railScroll=abilityNotice.querySelector('.cp-status-rail')?.scrollLeft??0;abilityNotice.dataset.markup=markup;abilityNotice.innerHTML=markup;const rail=abilityNotice.querySelector('.cp-status-rail');if(rail&&old?.round===m.round)rail.scrollLeft=railScroll}abilityNotice.hidden=!markup;
  if(old?.round!==m.round){selection=null;shopChoice=null;boostRank=null;otherRank=null;commandKey='';}
  if(!old){effects.begin(me.faction,m.players.find(p=>p.id!==s.me)?.faction,{hasDebrief:true})}
  if(m.round!==seenRound){seenRound=m.round;effects.round(me.faction,m.round,{quiet:!old&&m.round>1})}
  txt(title,s.room.name);brand.textContent='SUITS // TABLES · '+TABLES_UI_BUILD+(m.careerFlow?'':' · LEGACY MATCH');txt(round,'ROUND '+m.round+' / 4');txt(phase,{command:'COMMAND',targeting:'TARGETING',reaction:'ABILITY',combat:'COMBAT',reveal:'REVEAL',finished:'COMPLETE'}[m.phase]);
  const stageKey=m.phase+':'+m.players.filter(p=>!p.eliminated).length;if(stages.dataset.key!==stageKey){stages.dataset.key=stageKey;stages.innerHTML=phaseTracker(({command:0,targeting:2,reaction:2,combat:3,reveal:4,finished:4}[m.phase]));const prepare=stages.querySelectorAll('.phase-step')[2];if(prepare&&m.players.filter(p=>!p.eliminated).length>2)prepare.querySelector('span').textContent='Target';}
  board.dataset.phase=m.phase;board.dataset.duel=String(m.players.filter(p=>!p.eliminated).length===2);if(m.phase!=='reveal'&&debriefDialog.open)debriefDialog.close();phase.hidden=m.phase==='reveal';board.classList.toggle('motion-off',!motion());
  fog.hidden=!m.fog.active||m.phase==='finished';txt(fog,'◈ DENSE FOG · '+(m.fog.cap??0)+' HP MAX DAMAGE');
  const activeOpp=m.players.filter(p=>p.id!==s.me&&!p.eliminated);if(selection&&!activeOpp.some(p=>p.id===selection))selection=null;const showOpp=m.phase==='reveal'||m.phase==='finished'?m.players.filter(p=>p.id!==s.me):activeOpp;
  opponents.dataset.count=String(Math.max(1,showOpp.length));
  for(const p of m.players){
   const seat=players.get(p.id)||createSeat(p,p.id===s.me);
   const seatName=seat.meta.querySelector('.v11-hud-name small:last-child');
   if(p.id===s.me)txt(seatName,name(p.id));else{txt(seat.meta.querySelector('.v11-side'),screenName(p.id));txt(seatName,rankText(p.id));seatName.hidden=!rankText(p.id)}
   seat.node.hidden=p.id!==s.me&&!showOpp.some(x=>x.id===p.id);
   seat.node.classList.toggle('turn',m.phase==='combat'&&m.turn===p.id);seat.node.classList.toggle('out',p.eliminated);
   const selected=!me.targetLocked&&selection===p.id&&m.phase==='targeting',target=m.ownTarget===p.id||selected,canSelect=m.phase==='targeting'&&!me.targetLocked&&!me.eliminated&&!p.eliminated&&p.id!==s.me;
   seat.node.classList.toggle('target',target);seat.node.classList.toggle('selectable',canSelect&&!locked);
   seat.targetButton.hidden=!canSelect;seat.targetButton.disabled=locked;seat.targetButton.setAttribute('aria-pressed',String(selected));seat.targetButton.setAttribute('aria-label',(selected?'Selected target: ':'Target ')+screenName(p.id));txt(seat.targetLabel,selected?'SELECTED':'TARGET');
   seat.meta.title=name(p.id);
   txt(seat.meta.querySelector('.v11-deployed b'),(p.cardValues??p.played.map(r=>r>=20000?r-20000:modifiedValue(r,value)+(p.ability==='swarm-ascendancy'&&printed(r)===106?1:0))).reduce((a,b)=>a+b,0));txt(seat.cp,(p.cp??0)+' CP');
   const hpText=hp=>String(hp);if(seat.lastHp!==p.life){const before=seat.lastHp;seat.lastHp=p.life;updateHealthMeter(seat.fill,p.life,m.startingHp);if(before!=null&&before>p.life&&motion()){const start=performance.now(),target=p.life;const tick=now=>{if(dead||seat.lastHp!==target)return;const q=Math.min(1,(now-start)/520);txt(seat.hp,hpText(Math.round(before+(target-before)*q)));if(q<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)}else txt(seat.hp,hpText(p.life))}else if(!old||old.players.find(x=>x.id===p.id)?.cp!==p.cp)txt(seat.hp,hpText(p.life));
   const ranks=p.played,slotCount=Math.max(3,p.id===s.me||p.faction==='Alien Collective'||ranks.length>3?p.limit||3:3,ranks.length);while(seat.slots.length<slotCount){const e=el('div','table-slot slot','—');seat.field.append(e);seat.slots.push(e);seat.ranks.push(null)}while(seat.slots.length>slotCount){seat.slots.pop().remove();seat.ranks.pop()}
   for(let i=0;i<slotCount;i++){const slot=seat.slots[i],rank=ranks[i]??null;const swapped=(m.abilityEvents||[]).some(e=>e.kind==='infiltration'&&e.round===m.round&&(e.actor===p.id||e.target===p.id));const ownOriginal=p.id===s.me&&!swapped;const appearance=rank===null?null:publicAppearance?.get({...m,strict:swapped},p.id,i,rank);const ownAppearance=physicalCoordinates(rank)?physicalCardFromSnapshot(diamondDeck,rank,m.players.findIndex(x=>x.id===s.me)):ownOriginal&&p.faction==='Alien Collective'&&rank!==null?collectiveMatchAppearance(tagged(rank)?printed(rank):rank,diamondDeck):null;const cosmetic=JSON.stringify([appearance?.card_id,appearance?.visual_foil,appearance?.foil_positions,ownAppearance?.card_id,ownAppearance?.visual_foil]);const collectorChanged=slot.dataset.collectorAppearance!==cosmetic;const rankChanged=seat.ranks[i]!==rank;if(rankChanged||collectorChanged||slot.dataset.collectorOwn!==String(ownOriginal)||(!slot.firstElementChild&&rank!==null)){
     slot.dataset.collectorOwn=String(ownOriginal);slot.dataset.collectorAppearance=cosmetic;slot.replaceChildren();if(rank===null)slot.textContent='—';else{const style=p.ability==='swarm-ascendancy'&&printed(rank)===106?'swarm-boost':'';const c=appearance?renderCard(rank,appearance.faction,style,appearance):card(rank,p.faction,style,ownOriginal);slot.append(c);
      const ownPending=p.id===s.me&&pending&&pending.round===m.round&&pending.slot===i&&pending.rank===rank;
      if(rankChanged&&old&&old.round===m.round&&!ownPending){effects.deployed(p.faction,rank);if(motion())c.animate([{transform:'translateY(-10px)',opacity:.6},{transform:'translateY(0)',opacity:1}],{duration:250})}
     }seat.ranks[i]=rank;
   }
    const actual=p.cardValues?.[i],expected=rank===null?null:rank>=20000?rank-20000:value(rank);
    const face=slot.querySelector('.card');let badge=face?.querySelector('.effective-combat-value');
    if(face&&Number.isFinite(actual)&&actual!==expected){if(!badge){badge=el('span','effective-combat-value');badge.append(el('strong',''),el('small','','PTS'));face.append(badge)}txt(badge.firstElementChild,actual);badge.setAttribute('aria-label','Effective combat value '+actual)}else badge?.remove();
   }
   const dealt=m.result?.damage?.[p.id];const absorbed=m.result?.fog?.absorbed?.[p.id]||0;
   txt(seat.note,m.result&&dealt!==undefined?'−'+dealt+' HP'+(absorbed?' · '+absorbed+' fog':''):p.eliminated?'ELIMINATED':m.phase==='targeting'?(p.targetLocked?(p.id===s.me?'TARGET LOCKED':m.ownTarget===p.id?'YOUR TARGET':'TARGET LOCKED'):selection===p.id?'SELECTED':'CHOOSING TARGET'):m.ownTarget===p.id?'⊙ YOUR TARGET':m.phase==='command'?(p.commandLocked?'COMMAND LOCKED':'CHOOSING ABILITY'):p.played.length+'/'+(p.limit||3)+' · '+p.cardsLeft+' left'+(p.ability?' · '+p.ability.replaceAll('-',' '):''));
  }
  placeBattle(s,showOpp,alerts);
  if(pending){
   const confirmed=pending.round===m.round&&me.played[pending.slot]===pending.rank;
   if(confirmed){pending.flight?.settle(players.get(s.me).slots[pending.slot].firstElementChild);pending=null}
   else if(m.round!==pending.round||m.phase==='finished'||me.eliminated||(m.version>pending.version&&(!m.parallelCombat||m.turnToken!==pending.turnToken))){pending.flight?.remove();pending=null}
  }
  const desired=m.phase==='finished'||me.eliminated?[]:m.ownHand;
  const occurrences={},keys=desired.map(rank=>rank+':'+(occurrences[rank]=(occurrences[rank]||0)+1));
  for(const [key,n] of handCards){if(!keys.includes(key)){n.remove();handCards.delete(key)}}
  for(let i=0;i<desired.length;i++){const rank=desired[i],key=keys[i];let n=handCards.get(key);const style=me.ability==='swarm-ascendancy'?(printed(rank)===106?'swarm-boost':printed(rank)===108?'swarm-blocked':''):'';if(n&&n.dataset.unitStyle!==style){n.remove();handCards.delete(key);n=null}if(!n){n=card(rank,me.faction,style);n.dataset.unitStyle=style;n.type='button';n.onclick=()=>deploy(rank,n);handCards.set(key,n)}if(hand.children[i]!==n)hand.insertBefore(n,hand.children[i]??null)
   n.classList.toggle('swarm-blocked',me.ability==='swarm-ascendancy'&&printed(rank)===108);n.disabled=locked||m.phase!=='combat'||m.turn!==s.me||!!(m.ownLegal&&!m.ownLegal.includes(rank));n.classList.toggle('pending-card',pending?.node===n);
  }
  const text=m.phase==='finished'?(m.draw?drawTitle(m).toUpperCase():name(m.winner)+' WINS'):m.phase==='reveal'?'TARGETS DECLASSIFIED':me.eliminated?'SPECTATING':m.phase==='command'?(me.commandLocked?'COMMAND LOCKED · STANDBY':'SELECT CP ABILITY OR SAVE'):m.phase==='targeting'?(me.targetLocked?'TARGET LOCKED · '+screenName(m.ownTarget):selection?'CONFIRM YOUR TARGET':'TAP AN OPPONENT TO TARGET'):m.turn===s.me?'YOUR TURN — DEPLOY':m.engagementReady?'ENGAGEMENT READY · WAITING FOR TABLE':m.turn?name(m.turn)+' IS DEPLOYING':'WAITING FOR TABLE';
  const handPrompt=m.phase==='combat'?alerts.find(x=>x.prompt)?.prompt:'';txt(status,board.dataset.unified!=='true'&&handPrompt?handPrompt:text);txt(clockLabel,({command:'COMMAND',targeting:'TARGET',reaction:'ABILITY',combat:'COMBAT',reveal:'RESOLVE',finished:'COMPLETE'}[m.phase]));if(board.dataset.unified==='true'){txt(phase,m.phase==='combat'?(m.turn===s.me?'Your turn':m.engagementReady?'Engagement ready':m.turn?name(m.turn)+' is deploying':'Waiting for table'):m.phase==='reveal'?'':text);phase.className='turn-chip '+(m.phase==='combat'&&m.turn===s.me?'live':'')}else phase.className='';status.classList.toggle('your-turn',m.phase==='combat'&&m.turn===s.me&&!locked);
  if(!Array.isArray(m.cpStatuses)&&m.warp&&m.phase!=='command'&&m.phase!=='finished'){if(!board.querySelector('.warp-banner')){const w=el('div','warp-banner','WARP WORLD · LOWEST SCORE WINS');label.append(w)}}else label.querySelector('.warp-banner')?.remove();
  const choosing=(m.phase==='command'&&!me.commandLocked&&!me.eliminated)||!!m.ownReaction;board.classList.toggle('career-choosing',choosing);commandBody.hidden=!choosing;if(m.ownReaction)paintReaction();else if(choosing)paintCommand();summary.hidden=m.phase!=='finished';if(m.phase==='finished')paintSummary();const actionKey=[m.phase,me.commandLocked,me.cp,me.targetLocked,me.eliminated,selection,host,locked,JSON.stringify(m.ownSpecial),m.turn].join('|');
  if(actions.dataset.key!==actionKey){actions.dataset.key=actionKey;actions.replaceChildren();

   if(m.phase!=='finished'&&m.ownSpecial){const x=m.ownSpecial;if(x.infiltrate)actions.append(makeButton('Infiltration · Swap your 2',()=>void dispatch({action:'infiltrate'}),'primary'));if(x.fuse?.length>=2)actions.append(makeButton('Symbiosis · Fuse discarded cards',()=>specialPicker('fuse',x.fuse),'primary'));if(x.reserve)actions.append(makeButton('Synaptic Network · Reserve a unit',()=>specialPicker('reserve',m.ownHand),'primary'))}
   if(m.phase==='targeting'&&!me.targetLocked&&!me.eliminated){const b=makeButton(selection?'Lock target: '+screenName(selection):'Tap an opponent above',()=>{if(selection)void dispatch({action:'target',target:selection})},'primary');b.disabled=!selection||locked;actions.append(b)}
   if(m.phase==='finished'){if(host)actions.append(makeButton('Return to lobby',()=>send({action:'reopen'}),'primary'),makeButton('Close table',()=>send({action:'close'})));actions.append(makeButton('Leave table',()=>send({action:'leave'})))}
  }
  // Intelligence remains available without a second battlefield-covering toast.
  const intel=m.phase==='combat'?m.ownIntel:null;
  const intelText=intel?'Intel · '+name(intel.target)+': '+intel.ranks.map(cardLabel).join(' · '):'';
  const intelKey=intelText||'ENGAGEMENT';
  if(divider.dataset.intel!==intelKey){
   divider.dataset.intel=intelKey;divider.replaceChildren(el('span',intel?'boffin-intel table-intel-summary':'',intelKey));
  }
  txt(intelSummary,intelText);
  const inlineIntel=!!intel&&board.dataset.unified!=='true';
  intelSummary.hidden=!inlineIntel;
  if(inlineIntel)abilityNotice.append(intelSummary);else intelSummary.remove();
  if(m.result)showResult(m);
  if(m.phase!=='finished'){const clarity=tablesClarityModel(m,s.me,m.id??s.room.id??s.room.code);syncCombatClarity(board,clarity,{host:abilityNotice,seat:id=>({stat:players.get(id)?.meta,field:players.get(id)?.field}),divider:board.dataset.unified==='true'?divider:null,motion});}else clearCombatClarity(board);
  if(m.phase==='reveal'&&m.result)mountClarityResolveControls(board,{details:()=>{if(!debriefDialog.open)debriefDialog.showModal()},fallback:stages.querySelector('.phase-step:last-child')});
  const scopeId=m.id??s.room.id??s.room.code;actionQueue.phase(scopeId+':'+m.round,m.phase);actionQueue.enqueue(scopeId+':'+m.round,collectPublicActions(scopeId,m.round,m.cpStatuses??[]));
  const inspectionRows=m.players.flatMap(p=>p.played.flatMap((r,k)=>{
   const element=players.get(p.id)?.slots[k]?.querySelector('.card');const swapped=(m.abilityEvents||[]).some(e=>e.kind==='infiltration'&&e.round===m.round&&(e.actor===p.id||e.target===p.id));
   return element?[{element,publicAppearance:publicAppearance?.get({...m,strict:swapped},p.id,k,r),key:p.id+':'+k,rawRank:r,rank:printed(r),name:cardLabel(printed(r)),faction:element.dataset.collectorFaction||(tagged(r)?originFaction(r,p.faction):p.faction),basePoints:value(printed(r)),effectivePoints:p.cardValues?.[k]??modifiedValue(r,value)}]:[];
  }));
  cardInspector.refresh(inspectionRows,{matchId:m.id,round:m.round,mode:'tables',ownerName:s.seats.find(x=>x.player===s.me)?.name||'Your account',record:m.phase!=='finished',inspect:['combat','reveal'].includes(m.phase)},diamondDeck);
  const opponent=m.players.find(p=>p.id!==s.me&&!p.eliminated);
  syncPlatformBattle(board,{key:m.phase==='finished'?null:scopeId,round:m.round,rounds:4,cp:me.cp,abilities:m.ownAbilities,results:m.history??(m.result?[m.result]:[]),own:s.me,enemy:opponent?.id,complex:m.players.length!==2||board.dataset.unified!=='true'||m.phase==='reaction',inspect:key=>cardInspector.inspectKey(key)});

  if(['targeting','combat'].includes(m.phase))animateCrystallineGrowth(board,hand,{matchId:m.id,round:m.round,motion:motion()});
  if(drawer.open)drawMenu();
  clock();
 }
 function paintCommand(){
  const m=current.match,me=ownPlayer(),choices=m.ownAbilities||[],choice=choices.find(a=>a.id===shopChoice);const key=JSON.stringify([m.round,me.cp,choices,m.ownHand,shopChoice,boostRank,otherRank,locked]);if(key===commandKey)return;commandKey=key;
  const previous=commandBody.querySelector('.command-scroll')?.scrollTop||0;
  commandBody.replaceChildren();
  const scroll=el('div','command-scroll'),panel=el('div','panel shop');panel.append(el('h2','',displayFaction(me.faction)+' command center · '+me.cp+' CP'));
  for(const [heading,group] of [['Faction abilities',choices.filter(a=>!a.universal)],['Universal abilities',choices.filter(a=>a.universal)]]){if(group.length)panel.append(el('h2','',heading));for(const a of group){const t=document.createElement('template');t.innerHTML=commandChoice({...a,selected:shopChoice===a.id,disabled:!a.available||locked});const btn=t.content.firstElementChild;btn.onclick=()=>{shopChoice=shopChoice===a.id?null:a.id;boostRank=null;otherRank=null;paintCommand()};panel.append(btn)}}
  const save=makeButton('Save CP',()=>{shopChoice=null;boostRank=null;otherRank=null;paintCommand()},'save-choice'+(!shopChoice?' selected':''));save.disabled=locked;panel.append(save);
  if(['overclock','mutation','retreat','recall'].includes(shopChoice)){const prep=el('div','panel prepare');prep.append(el('h2','','Select a card from your hand'));const cards=el('div','cards');for(const r of m.ownHand){const c=card(r,me.faction,r===boostRank?'mark':'');c.disabled=locked;c.onclick=()=>{boostRank=r;paintCommand()};cards.append(c)}prep.append(cards);if(shopChoice==='recall'){prep.append(el('h2','','Choose discarded card to recover'));const pool=el('div','cards');for(const r of m.ownDiscard||[]){const c=card(r,me.faction,r===otherRank?'mark':'');c.disabled=locked;c.onclick=()=>{otherRank=r;paintCommand()};pool.append(c)}prep.append(pool)}panel.append(prep)}
  if(['zombify','illegal-upgrade'].includes(shopChoice)){const prep=el('div','panel prepare'),row=el('div','cards universal-discard-cards');prep.append(el('h2','',shopChoice==='zombify'?'Choose one discarded card':'Choose two discarded cards'));for(const x of discardChoices(me,shopChoice,m.ownDiscard||[])){const c=card(x.rank,me.faction,[boostRank,otherRank].includes(x.slot)?'mark':'');c.disabled=locked;c.onclick=()=>{if(shopChoice==='zombify'){boostRank=x.slot;otherRank=null}else if(boostRank===x.slot){boostRank=otherRank;otherRank=null}else if(otherRank===x.slot)otherRank=null;else if(boostRank===null)boostRank=x.slot;else otherRank=x.slot;paintCommand()};row.append(c)}prep.append(row);panel.append(prep)}
  scroll.append(panel);commandBody.append(scroll);const t=document.createElement('template');t.innerHTML=commandFooter({cp:me.cp,choice,disabled:locked||(['overclock','mutation','retreat','recall','zombify','illegal-upgrade'].includes(shopChoice)&&boostRank===null)||['recall','illegal-upgrade'].includes(shopChoice)&&otherRank===null});const footer=t.content.firstElementChild;footer.querySelector('button').onclick=()=>void dispatch({action:'command',ability:shopChoice,...(['overclock','mutation','retreat','recall'].includes(shopChoice)?{rank:boostRank,other:otherRank}:{}),...(['zombify','illegal-upgrade'].includes(shopChoice)?{slots:[boostRank,...(shopChoice==='illegal-upgrade'?[otherRank]:[])]}:{})});commandBody.append(footer);scroll.scrollTop=previous;
 }
 function paintSummary(){const m=current.match;if(summaryKey===m.id)return;summaryKey=m.id;const win=m.winner===current.me,kind=m.draw?'draw':win?'win':'loss',title=m.draw?drawTitle(m):win?'Victory':'Defeat',reason=m.round+' engagements · '+(m.draw?'Draw':name(m.winner)+' wins');const seats=[...m.players].sort((a,b)=>Number(b.id===m.winner)-Number(a.id===m.winner)||Number(b.id===current.me)-Number(a.id===current.me));const log=el('div','summary-log');for(const r of m.history??[]){const detail=el('details','round-review'),title=el('summary','','Engagement '+r.round);detail.append(title);for(const p of r.players)if(Object.hasOwn(r.scores,p.id))detail.append(el('p','',name(p.id)+' · '+r.scores[p.id]+' score · '+p.life+' HP'));log.append(detail)}log.insertAdjacentHTML('afterbegin',statusRecapMarkup(m.cpStatuses,{opponentName:screenName}));summary.innerHTML=resultHero(title,kind,reason,'Tables')+resultSeats(seats.map(p=>({name:name(p.id),faction:displayFaction(p.faction),color:factionColor(p.faction),hp:p.life,note:p.id===current.me?'You':p.eliminated?'Eliminated':''})))+'<section class="result-reward" role="status"><small>Checking progression XP…</small></section><div class="result-online-progress"></div>'+resultDisclosure('history','Engagement history',log.innerHTML);const xp=summary.querySelector('.result-reward'),progress=summary.querySelector('.result-online-progress'),id=m.id;void reward(id).then(async n=>{if(dead||current?.match?.id!==id)return;xp.innerHTML=onlineRewardMarkup(n);if(n!=null){animateResultXP(xp.querySelector('.result-xp-number'),n,{motion:motion()});try{const profile=await progression();if(!dead&&current?.match?.id===id&&profile?.progression)progress.innerHTML=resultProgress(profile,m.players.find(p=>p.id===current.me)?.faction,progressionBefore)}catch{}}}).catch(()=>{if(!dead&&current?.match?.id===id)xp.textContent='XP available after account sync.'});}

 function paintReaction(){
  const m=current.match,q=m.ownReaction,key=JSON.stringify([m.version,q,locked]);if(reactionKey===key)return;reactionKey=key;commandKey='';commandBody.replaceChildren();const panel=el('div','panel shop');panel.append(el('h2','',({reckoning:'RECKONING · Choose your sacrifice',advanced:'ADVANCED RECON · Choose discards',symbiosis:'SYMBIOSIS · Sacrifice one deployed card',sabotage:'SYSTEMS SABOTAGE · Sacrifice one deployed card',boomerang:'BOOMERANG · Return an enemy card',annex:'ANNEX · Swap two cards'}[q.kind])));let rank=null,other=null,slot=null;
  const confirm=makeButton('Confirm & continue',()=>void dispatch({action:'react',rank,other,slot,sabotage:!!check?.checked}),'primary');let check=null;
  const refresh=()=>{confirm.disabled=locked||(q.enemySlots?(q.enemySlots.length>0&&other===null||q.kind==='annex'&&q.slots.length>0&&slot===null):q.kind==='advanced'?(q.ranks.length&&q.enemyRanks.length&&(rank===null||other===null)):q.slots?q.slots.length&&slot===null:q.ranks.length&&rank===null)};
  const choices=(arr,heading,choose)=>{panel.append(el('h2','',heading));const row=el('div','cards');for(const x of arr){const c=card(x.rank??x,heading.startsWith('Enemy')||heading.startsWith('Opponent')?(m.players.find(p=>p.id===q.target)?.faction||ownPlayer().faction):ownPlayer().faction,'',!heading.startsWith('Enemy')&&!heading.startsWith('Opponent'));c.disabled=locked;c.onclick=()=>{for(const n of row.children)n.classList.remove('mark');c.classList.add('mark');choose(x);refresh()};row.append(c)}panel.append(row)};
  if(q.slots)choices(q.slots,'Your battlefield',x=>slot=x.slot);else if(q.ranks)choices(q.ranks,'Your hand',x=>rank=x);
  if(q.enemySlots)choices(q.enemySlots,'Enemy battlefield',x=>other=x.slot);
  if(q.kind==='advanced'){choices(q.enemyRanks,'Opponent hand',x=>other=x);if(q.sabotage){const label=el('label','',' Systems Sabotage (+2 CP, choose your 2)');check=el('input');check.type='checkbox';label.prepend(check);panel.append(label);check.onchange=()=>{if(check.checked&&rank!==2){check.checked=false;return}refresh()}}}
  if(q.kind==='reckoning')panel.append(el('p','muted','The selected rank is discarded and its value deducted from your HP.'));
  panel.append(confirm);commandBody.append(panel);refresh();
 }
 function specialPicker(kind,ranks){
  const d=document.createElement('dialog');d.className='table-command-dialog';let first=null,second=null;const panel=el('div','panel shop'),row=el('div','cards');panel.append(el('h2','',kind==='fuse'?'Choose two discarded cards':'Choose a unit to reserve'));
  const confirm=makeButton('Confirm',async()=>{const ok=await dispatch({action:kind,rank:first,other:second});if(ok)d.close()},'primary');confirm.disabled=true;
  for(const r of ranks){const c=card(r,ownPlayer().faction);c.disabled=false;c.onclick=()=>{if(kind==='reserve'){first=r;for(const n of row.children)n.classList.remove('mark');c.classList.add('mark')}else if(first===null){first=r;c.classList.add('mark')}else if(first!==r){second=r;for(const n of row.children)if(n!==c&&n.dataset.rank!==String(first))n.classList.remove('mark');c.classList.add('mark')}else{first=null;second=null;for(const n of row.children)n.classList.remove('mark')}confirm.disabled=first===null||kind==='fuse'&&second===null};c.dataset.rank=r;row.append(c)}
  panel.append(row,confirm,makeButton('Cancel',()=>d.close()));d.append(panel);board.append(d);d.addEventListener('close',()=>d.remove());d.showModal();
 }
 async function dispatch(body){
  if(locked||dead)return;locked=true;update(current);
  try{return await send(body)}finally{locked=false;if(!dead)update(current)}
 }
 async function deploy(rank,n){
  if(locked||dead||current.match.phase!=='combat'||current.match.turn!==current.me||!current.match.ownHand.includes(rank)||current.match.ownLegal&&!current.match.ownLegal.includes(rank))return;
  const m=current.match,me=ownPlayer(),slot=players.get(current.me).slots[me.played.length];
  selectionHaptic(pref('haptics'));effects.selected(me.faction);effects.deployed(me.faction,rank);
  pending={rank,node:n,slot:me.played.length,round:m.round,version:m.version,turnToken:m.turnToken,flight:flight(n,slot)};
  n.classList.add('pending-card');
  try{await dispatch({action:'play',rank,handIndex:Array.from(hand.children).indexOf(n)})}finally{
   if(pending?.rank===rank){const failed=pending;locked=true;await failed.flight?.rollback();if(pending===failed)pending=null;locked=false;n.classList.remove('pending-card')}
   if(!dead)update(current);
  }
 }
 return {update,destroy(){dead=true;if(debriefDialog.open)debriefDialog.close();clearCombatClarity(board);destroyPlatformBattle(board);actionQueue.clear();cardInspector.destroy();pending?.flight?.remove();effects.end();board.remove()}};
}
