import {humanCard,factionColor,factionSymbol} from './battle-ui-v1029.mjs';
import {selectionHaptic} from './selection-haptic-v110-09.mjs';
import {installCardEffects} from './card-sfx-v1111.mjs';

export const TABLES_UI_BUILD='1.1.49';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
const txt=(n,v)=>{if(n.textContent!==String(v))n.textContent=v};
const pref=key=>{try{return localStorage.getItem('suits.ui.'+key)!=='off'}catch{return true}};
const motion=()=>pref('motion')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
const rankLabel=r=>({11:'J',12:'Q',13:'K',14:'A'}[r]||String(r));
const makeButton=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
function card(rank,faction){const t=document.createElement('template');const alien={106:'drone',108:'demon',103:'queen'}[rank];if(faction==='Alien Collective'&&alien){t.innerHTML='<button class="card table-rank table-alien-card" disabled aria-label="'+alien+'"><img src="./assets/alien-'+alien+'-v1055.webp" alt="'+alien+'"></button>'}else if(faction==='Crystalline'&&rank>=400){const base=Math.floor((rank-400)/10),growth=2*((rank-400)%10);t.innerHTML=humanCard(base+growth,faction,'','table-rank');for(const e of t.content.querySelectorAll('.corner'))e.firstChild.textContent=String(base+growth);t.content.querySelector('.pip strong').textContent=String(base+growth);}else t.innerHTML=humanCard(rank,faction,'','table-rank');return t.content.firstElementChild}
function flight(card,slot){
 if(!motion()||!card?.animate||!slot)return null;
 const a=card.getBoundingClientRect(),b=slot.getBoundingClientRect();
 if(!a.width||!b.width)return null;
 const ghost=card.cloneNode(true);ghost.disabled=true;ghost.classList.add('table-flight');
 Object.assign(ghost.style,{position:'fixed',left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px',margin:'0',zIndex:'99',pointerEvents:'none',transformOrigin:'top left'});
 document.body.append(ghost);
 const animation=ghost.animate([{transform:'translate(0,0) scale(1,1)'},{transform:'translate('+(b.left-a.left)+'px,'+(b.top-a.top)+'px) scale('+b.width/a.width+','+b.height/a.height+')'}],{duration:250,easing:'cubic-bezier(.22,.75,.22,1)',fill:'forwards'});
 return {ghost,animation,remove(){animation.cancel();ghost.remove()},settle(destination){const finish=()=>{destination?.classList.remove('arriving-card');ghost.remove();animation.cancel()};destination?.classList.add('arriving-card');animation.finished.then(finish,finish)},async rollback(){try{animation.reverse();await animation.finished}catch{}finally{ghost.remove();animation.cancel()}}};
}
export function mountTableBattlefield(root,{send,clock,fogTemplate,openRules}){
 const effects=installCardEffects({storage:localStorage});
 const board=el('section','table-battle');
 const head=el('header','table-top'),label=el('div','table-heading'),brand=el('small','','SUITS // TABLES · '+TABLES_UI_BUILD),title=el('strong','table-title');
 label.append(brand,title);
 const drawer=document.createElement('dialog');drawer.className='table-drawer';
 const drawerBody=el('div','table-drawer-body'),close=makeButton('Return to battle',()=>drawer.close(),'primary');
 const rulesButton=makeButton('TABLES RULES',()=>{drawer.close();openRules?.()},'table-rules-button');rulesButton.setAttribute('aria-haspopup','dialog');drawer.append(rulesButton,drawerBody,close);
 const menu=makeButton('☰',()=>{drawMenu();drawer.showModal()},'table-menu');menu.setAttribute('aria-label','Table menu, rules and host controls');
 head.append(label,menu);
 const phasebar=el('div','table-phasebar'),round=el('small'),phase=el('strong'),timer=el('strong','table-clock');timer.id='match-clock';phasebar.append(round,phase,timer);
 const stages=el('div','table-stages');const stageNodes=['COMMAND','TARGET','COMBAT','RESOLVE'].map(x=>el('span','',x));stages.append(...stageNodes);
 const fog=el('div','table-fog-inline'),arena=el('div','table-arena'),opponents=el('div','table-opponents'),center=el('div','table-center','SUITS'),own=el('div','table-own');
 const status=el('div','table-status'),debrief=el('div','table-round-debrief'),hand=el('div','table-hand-fixed'),actions=el('div','table-actions');
 const commandDialog=document.createElement('dialog');commandDialog.className='table-command-dialog';const commandBody=el('div','table-command-body');commandDialog.append(commandBody,makeButton('Close',()=>commandDialog.close()));const fogDialog=document.createElement('dialog');fogDialog.className='table-fog-dialog';fogDialog.append(fogTemplate.content.cloneNode(true));
 const fogClose=makeButton('Engage',()=>fogDialog.close(),'primary');fogDialog.append(fogClose);
 arena.append(center,opponents,debrief);debrief.hidden=true;
 board.append(head,phasebar,stages,fog,arena,own,status,hand,actions,drawer,fogDialog,commandDialog);root.replaceChildren(board);
 const players=new Map(),handCards=new Map();
 let current=null,pending=null,selection=null,seenFog=false,seenRound=0,seenResult=null,dead=false,locked=false;
 const name=id=>current?.seats.find(x=>x.player===id)?.name||'Commander';
 const ownPlayer=()=>current.match.players.find(x=>x.id===current.me);
 function createSeat(p,isMe){
  const node=el('article','table-seat'+(isMe?' own-seat':'')),meta=el('div','table-seat-meta'),who=el('strong','seat-name'),hp=el('span','seat-hp'),track=el('div','seat-track'),fill=el('div','seat-fill'),field=el('div','table-field'),note=el('small','seat-note');
  node.style.setProperty('--team',factionColor(p.faction));meta.append(who,hp);track.append(fill);
  const slots=Array.from({length:3},()=>{const e=el('div','table-slot','—');field.append(e);return e});
  node.append(meta,track,field,note);
  node.onclick=()=>{const m=current.match,me=ownPlayer();if(!isMe&&m.phase==='targeting'&&!me.eliminated&&!me.targetLocked&&!m.players.find(x=>x.id===p.id)?.eliminated&&!locked){selection=p.id;update(current)}};
  (isMe?own:opponents).append(node);
  const item={node,who,hp,fill,field,slots,note,lastHp:null,ranks:[null,null,null]};players.set(p.id,item);return item;
 }
 function drawMenu(){
  if(!current)return;const s=current,m=s.match;
  drawerBody.replaceChildren(el('h2','','Table command'),el('p','',s.room.name+' · '+(s.room.host===s.me?'You are host':'Host: '+name(s.room.host))));
  for(const p of m.players){const seat=s.seats.find(x=>x.player===p.id);drawerBody.append(el('p','',name(p.id)+' · '+(p.eliminated?'Spectating':seat?.active?'Connected':'Inactive · auto-play')))}
  drawerBody.append(el('small','','Invites, removals and settings are locked during combat.'));if(m.result){const log=el('div','table-reveal-list');log.append(el('h3','','Damage report'));for(const a of m.result.attacks)log.append(el('small','',name(a.from)+' → '+name(a.to)+' · '+a.damage+' raw damage'));drawerBody.append(log)}
 }
 function showResult(m){
  const r=m.result;if(!r)return;
  const key=m.id+':'+r.round;if(seenResult===key)return;seenResult=key;
  effects.debrief(r.round);
  for(const p of r.players){const seat=players.get(p.id),damage=r.damage[p.id]||0;if(damage&&seat&&motion())seat.node.animate([{boxShadow:'0 0 18px #ed6570'},{boxShadow:'none'}],{duration:650})}
  // Show every attack, including blocked attacks, without revealing anything before settlement.
  const list=el('div','table-reveal-list');debrief.replaceChildren(el('strong','','ENGAGEMENT '+r.round+' · DEBRIEF'));
  for(const p of r.players.filter(p=>Object.hasOwn(r.scores,p.id))){const row=el('div','table-debrief-row'),who=el('b','',name(p.id)),score=el('span','',r.scores[p.id]+' SCORE'),damage=el('span','',r.damage[p.id]?'−'+r.damage[p.id]+' HP':'0 HP LOST');who.style.color=factionColor(m.players.find(x=>x.id===p.id).faction);row.append(who,score,damage);list.append(row)}
  for(const a of r.attacks)list.append(el('small','',name(a.from)+' → '+name(a.to)+' · '+a.damage+' raw damage'));
  debrief.append(list);debrief.hidden=false;
  if(m.phase==='reveal'&&motion()){
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),box=board.getBoundingClientRect();svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height);svg.classList.add('table-attack-overlay');board.append(svg);
   for(const a of r.attacks){const from=players.get(a.from)?.node,to=players.get(a.to)?.node;if(!from||!to)continue;const x=from.getBoundingClientRect(),y=to.getBoundingClientRect(),line=document.createElementNS(ns,'line');const color=factionColor(m.players.find(p=>p.id===a.from).faction);line.setAttribute('x1',String(x.left+x.width/2-box.left));line.setAttribute('y1',String(x.top+x.height/2-box.top));line.setAttribute('x2',String(y.left+y.width/2-box.left));line.setAttribute('y2',String(y.top+y.height/2-box.top));line.setAttribute('stroke',color);line.setAttribute('stroke-width',a.damage?3:1);line.setAttribute('stroke-dasharray',a.damage?'none':'4 5');svg.append(line);if(line.animate)line.animate([{opacity:0},{opacity:.9},{opacity:0}],{duration:1200,fill:'forwards'});}
   setTimeout(()=>svg.remove(),1250);
  }
 }
 function update(s){
  if(dead)return;const old=current?.match,m=s.match;current=s;const me=ownPlayer(),host=s.room.host===s.me;
  if(old?.round!==m.round){selection=null;}
  if(!old){effects.begin(me.faction,m.players.find(p=>p.id!==s.me)?.faction,{hasDebrief:true})}
  if(m.round!==seenRound){seenRound=m.round;effects.round(me.faction,m.round,{quiet:!old&&m.round>1})}
  txt(title,s.room.name);brand.textContent='SUITS // TABLES · '+TABLES_UI_BUILD+(m.careerFlow?'':' · LEGACY MATCH');txt(round,'ENGAGEMENT '+m.round+' / 4');txt(phase,{command:'COMMAND',targeting:'CLASSIFIED',combat:'COMBAT',reveal:'REVEAL',finished:'COMPLETE'}[m.phase]);
  stageNodes.forEach((n,i)=>n.classList.toggle('active',i===({command:0,targeting:1,combat:2,reveal:3,finished:3}[m.phase])));
  board.dataset.phase=m.phase;board.dataset.duel=String(m.players.filter(p=>!p.eliminated).length===2);stageNodes[1].hidden=!!m.careerFlow&&m.players.filter(p=>!p.eliminated).length===2;if(m.phase!=='reveal'&&m.phase!=='finished')debrief.hidden=true;board.classList.toggle('motion-off',!motion());
  fog.hidden=!m.fog.active||m.phase==='finished';txt(fog,'◈ DENSE FOG · '+(m.fog.cap??0)+' HP MAX DAMAGE');
  if(m.fog.active&&!seenFog){seenFog=true;if(m.phase==='targeting'||m.phase==='combat'){fogDialog.showModal();setTimeout(()=>{if(fogDialog.open)fogDialog.close()},2200)}}
  if(!['targeting','combat'].includes(m.phase)&&fogDialog.open)fogDialog.close();
  const activeOpp=m.players.filter(p=>p.id!==s.me&&!p.eliminated);const showOpp=m.phase==='reveal'||m.phase==='finished'?m.players.filter(p=>p.id!==s.me):activeOpp;
  opponents.dataset.count=String(Math.max(1,showOpp.length));
  for(const p of m.players){
   const seat=players.get(p.id)||createSeat(p,p.id===s.me);
   seat.node.hidden=p.id!==s.me&&!showOpp.some(x=>x.id===p.id);
   seat.node.classList.toggle('turn',m.phase==='combat'&&m.turn===p.id);seat.node.classList.toggle('out',p.eliminated);
   seat.node.classList.toggle('target',m.ownTarget===p.id||(!me.targetLocked&&selection===p.id&&m.phase==='targeting'));
   seat.node.classList.toggle('selectable',m.phase==='targeting'&&!me.targetLocked&&!me.eliminated&&!p.eliminated&&p.id!==s.me&&!locked);
   txt(seat.who,factionSymbol(p.faction)+' '+name(p.id)+(p.id===s.me?' · YOU':'')+(p.id===s.room.host?' ♛':''));
   const hpText=hp=>hp+' HP'+(m.arsenal&&p.faction!=='Crystalline'?' · '+p.cp+' CP':'');if(seat.lastHp!==p.life){const before=seat.lastHp;seat.lastHp=p.life;seat.fill.style.width=(100*p.life/m.startingHp)+'%';if(before!=null&&before>p.life&&motion()){const start=performance.now(),target=p.life;const tick=now=>{if(dead||seat.lastHp!==target)return;const q=Math.min(1,(now-start)/520);txt(seat.hp,hpText(Math.round(before+(target-before)*q)));if(q<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)}else txt(seat.hp,hpText(p.life))}else if(!old||old.players.find(x=>x.id===p.id)?.cp!==p.cp)txt(seat.hp,hpText(p.life));
   const ranks=p.played,slotCount=Math.max(3,p.limit||3,ranks.length);while(seat.slots.length<slotCount){const e=el('div','table-slot','—');seat.field.append(e);seat.slots.push(e);seat.ranks.push(null)}while(seat.slots.length>slotCount){seat.slots.pop().remove();seat.ranks.pop()}
   for(let i=0;i<slotCount;i++){const slot=seat.slots[i],rank=ranks[i]??null;if(seat.ranks[i]!==rank||(!slot.firstElementChild&&rank!==null)){
     slot.replaceChildren();if(rank===null)slot.textContent='—';else{const c=card(rank,p.faction);slot.append(c);
      const ownPending=p.id===s.me&&pending&&pending.round===m.round&&pending.slot===i&&pending.rank===rank;
      if(old&&old.round===m.round&&!ownPending){effects.deployed(p.faction,rank);if(motion())c.animate([{transform:'translateY(-10px)',opacity:.6},{transform:'translateY(0)',opacity:1}],{duration:250})}
     }seat.ranks[i]=rank;
   }}
   const dealt=m.result?.damage?.[p.id];const absorbed=m.result?.fog?.absorbed?.[p.id]||0;
   txt(seat.note,m.result&&dealt!==undefined?'−'+dealt+' HP'+(absorbed?' · '+absorbed+' fog':''):p.eliminated?'ELIMINATED':m.phase==='targeting'?(p.targetLocked?'TARGET LOCKED':selection===p.id?'SELECTED':'CHOOSING TARGET'):m.ownTarget===p.id?'⊙ YOUR TARGET':m.phase==='command'?(p.commandLocked?'COMMAND LOCKED':'CHOOSING ABILITY'):p.played.length+'/'+(p.limit||3)+' · '+p.cardsLeft+' left'+(p.ability?' · '+p.ability.replaceAll('-',' '):''));
  }
  if(pending){
   const confirmed=pending.round===m.round&&me.played[pending.slot]===pending.rank;
   if(confirmed){pending.flight?.settle(players.get(s.me).slots[pending.slot].firstElementChild);pending=null}
   else if(m.round!==pending.round||m.phase==='finished'||me.eliminated||m.version>pending.version){pending.flight?.remove();pending=null}
  }
  const desired=m.phase==='finished'||me.eliminated?[]:m.ownHand;
  const occurrences={},keys=desired.map(rank=>rank+':'+(occurrences[rank]=(occurrences[rank]||0)+1));
  for(const [key,n] of handCards){if(!keys.includes(key)){n.remove();handCards.delete(key)}}
  for(let i=0;i<desired.length;i++){const rank=desired[i],key=keys[i];let n=handCards.get(key);if(!n){n=card(rank,me.faction);n.type='button';n.onclick=()=>deploy(rank,n);handCards.set(key,n);hand.append(n)}
   n.disabled=locked||m.phase!=='combat'||m.turn!==s.me||!!(m.ownLegal&&!m.ownLegal.includes(rank));n.classList.toggle('pending-card',pending?.node===n);
  }
  const text=m.phase==='finished'?(m.draw?'DRAW':name(m.winner)+' WINS'):m.phase==='reveal'?'TARGETS DECLASSIFIED':me.eliminated?'SPECTATING':m.phase==='command'?(me.commandLocked?'COMMAND LOCKED · STANDBY':'SELECT CP ABILITY OR SAVE'):m.phase==='targeting'?(me.targetLocked?'TARGET CLASSIFIED · STANDBY':'SELECT YOUR TARGET'):m.turn===s.me?'YOUR TURN — DEPLOY':name(m.turn)+' IS DEPLOYING';
  txt(status,text);status.classList.toggle('your-turn',m.phase==='combat'&&m.turn===s.me&&!locked);
  if((m.phase!=='command'||me.commandLocked)&&commandDialog.open)commandDialog.close();const actionKey=[m.phase,me.commandLocked,me.cp,me.targetLocked,me.eliminated,selection,host,locked].join('|');
  if(actions.dataset.key!==actionKey){actions.dataset.key=actionKey;actions.replaceChildren();
   if(m.phase==='command'&&!me.commandLocked&&!me.eliminated){const open=makeButton('Command center · '+me.cp+' CP',()=>openCommand(),'primary');open.disabled=locked;const save=makeButton('Save CP',()=>void dispatch({action:'command',ability:null}));save.disabled=locked;actions.append(open,save)}
   if(m.phase==='targeting'&&!me.targetLocked&&!me.eliminated){const b=makeButton(selection?'Confirm '+name(selection):'Choose an opponent',()=>{if(selection)void dispatch({action:'target',target:selection})},'primary');b.disabled=!selection||locked;actions.append(b)}
   if(m.phase==='finished'){if(host)actions.append(makeButton('Return to lobby',()=>send({action:'reopen'}),'primary'),makeButton('Close table',()=>send({action:'close'})));actions.append(makeButton('Leave table',()=>send({action:'leave'})))}
  }
  if(m.result)showResult(m);if(m.phase==='command'&&old?.phase!=='command'&&!me.commandLocked&&!me.eliminated&&!document.querySelector('dialog[open]'))openCommand();
  if(drawer.open)drawMenu();
  clock();
 }
 function openCommand(){
  const m=current.match;if(m.phase!=='command'||ownPlayer().commandLocked)return;
  commandBody.replaceChildren(el('h2','','COMMAND CENTER'),el('p','',ownPlayer().cp+' CP available'));
  for(const a of m.ownAbilities||[]){const group=el('div','table-command-option'),rank=el('select');if(a.id==='overclock')for(const r of m.ownHand){const opt=el('option','',rankLabel(r));opt.value=r;rank.append(opt)}
   const button=makeButton(a.name+' · '+a.cost+' CP',async()=>{const ok=await dispatch({action:'command',ability:a.id,...(a.id==='overclock'?{rank:Number(rank.value)}:{})});if(ok&&commandDialog.open)commandDialog.close()},'primary');button.disabled=!a.available||locked;group.append(button,el('small','',a.desc));if(a.id==='overclock')group.append(rank);commandBody.append(group)}
  commandBody.append(makeButton('Save CP',async()=>{if(await dispatch({action:'command',ability:null})&&commandDialog.open)commandDialog.close()}));
  if(!commandDialog.open)commandDialog.showModal();
 }
 async function dispatch(body){
  if(locked||dead)return;locked=true;update(current);
  try{return await send(body)}finally{locked=false;if(!dead)update(current)}
 }
 async function deploy(rank,n){
  if(locked||dead||current.match.phase!=='combat'||current.match.turn!==current.me||!current.match.ownHand.includes(rank)||current.match.ownLegal&&!current.match.ownLegal.includes(rank))return;
  const m=current.match,me=ownPlayer(),slot=players.get(current.me).slots[me.played.length];
  selectionHaptic(pref('haptics'));effects.selected(me.faction);effects.deployed(me.faction,rank);
  pending={rank,node:n,slot:me.played.length,round:m.round,version:m.version,flight:flight(n,slot)};
  n.classList.add('pending-card');
  try{await dispatch({action:'play',rank})}finally{
   if(pending?.rank===rank){const failed=pending;locked=true;await failed.flight?.rollback();if(pending===failed)pending=null;locked=false;n.classList.remove('pending-card')}
   if(!dead)update(current);
  }
 }
 return {update,destroy(){dead=true;pending?.flight?.remove();effects.end();board.remove()}};
}
