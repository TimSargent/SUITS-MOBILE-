import {start,play,buy,next,ready,botPrepare,botCard,shopFor,canDeployRank,deploymentLimit,deployedValue,breakdown,value,label,ALIEN,DRONE,DEMON,QUEEN} from './engine-v1092.mjs';
import {humanCard} from './battle-ui-v1029.mjs';
import {selectionHaptic} from './selection-haptic-v110-09.mjs';
import {fadeUpdate,fadeIn,fadeAway} from './suits-motion-v110-08.mjs';
import {tacticalTip} from './carty-tips-v110-06.mjs';
import {chooseCard} from './ai-v1037.mjs';
import {PREDATOR,isPredatorCard} from './predator-v1043.mjs';
const HUMAN=['Diamonds','Verd','Afton Down','Boffin'];
const colors={'Diamonds':'#ed7883','Verd':'#8bda8b','Afton Down':'#e2c37a','Boffin':'#83c7f4',[ALIEN]:'#bca0ef',[PREDATOR]:'#bbc0ca'};
const symbols={'Diamonds':'♦','Verd':'♣','Afton Down':'♥','Boffin':'♠',[ALIEN]:'◈',[PREDATOR]:'⟐'};
const art={[DRONE]:'alien-drone-v1055.webp',[DEMON]:'alien-demon-v1055.webp',[QUEEN]:'alien-queen-v1055.webp'};
const display=f=>f===PREDATOR?'Gladiators':f;
const engineFaction=f=>f==='Gladiators'?PREDATOR:f;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const clockText=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export function makeBattle(config,rng=Math.random){
 const you=engineFaction(config.faction),enemy=config.opponent==='Random'?HUMAN[Math.floor(rng()*HUMAN.length)]:engineFaction(config.opponent);
 return start([you,enemy],{life:Math.max(1,Math.min(100,Number(config.hp)||15)),smallStraight:true,smallStraightBonus:18,hiveInterference:true,alienTier:config.alienTier||'swarm',playerAlienTier:'swarm'},rng);
}
// Live card markup: copied directly from accounts-v070.html; human cards use the shared renderer.
const alienCardArt={[DRONE]:'./assets/alien-drone-v1055.webp',[DEMON]:'./assets/alien-demon-v1055.webp',[QUEEN]:'./assets/alien-queen-v1055.webp'};
export function productionCard(r,f,action,extra=''){
 if(isPredatorCard(r)){const v=label(r);return '<button class="card predator-card '+extra+'" '+(action?'data-action="'+action+'"':'disabled')+' aria-label="Gladiator, '+v+' points'+(extra.includes('field-protected')?', protected from field discard':'')+'"><span class="corner">'+v+'</span><span class="pip"><strong>'+v+'</strong><i aria-hidden="true">⟐</i></span></button>'}
 const art=alienCardArt[r];
 // Base unit identity follows the deployed card even if Infiltration changes its side.
 if(art){const name=label(r),boosted=r===DRONE&&extra.includes('swarm-boost'),points=boosted?7:value(r);return '<button class="card alien-card '+extra+'" '+(action?'data-action="'+action+'"':'disabled')+' aria-label="'+name+', '+points+' points, Alien Collective"><img class="alien-face" src="'+art+'" alt="'+name+' · '+points+'" draggable="false">'+(boosted?'<span class="swarm-points">7</span>':'')+(extra.includes('swarm-blocked')?'<span class="swarm-lock">BLOCKED</span>':'')+'</button>';}

 return humanCard(r,f,action,extra)}

export function labCard(rank,p,action='',extra=''){
 const tags=['lab-card',extra];
 if(p.ability==='swarm-ascendancy'&&rank===DRONE)tags.push('swarm-boost');
 if(p.ability==='swarm-ascendancy'&&rank===DEMON&&extra.includes('hand-card'))tags.push('swarm-blocked');
 if(isPredatorCard(rank)&&extra.includes('field-card'))tags.push('field-protected');
 return productionCard(rank,p.faction,action,tags.join(' ')).replace('<button ','<button type="button" ').replace('data-action="'+action+'"','data-battle="'+action+'" data-rank="'+rank+'"');
}
function card(rank,p,action='',extra=''){return labCard(rank,p,action,extra)}

export function mountBattleLab(host,config){
 const s=makeBattle(config),{settings,onExit}=config;
 let dead=false,locked=false,view='combat',clockUntil=Date.now()+60000,botTimer=0,roundReport=0,choice=null,phaseKey='',endTimer=0;
 const sounds={};
 const reduce=()=>!settings.motion||matchMedia('(prefers-reduced-motion: reduce)').matches;
 function sound(file,vol=.55){if(!settings.sfx||document.hidden||dead)return;try{const a=sounds[file]??=new Audio('./assets/'+file);a.volume=vol;a.currentTime=0;void a.play().catch(()=>{})}catch{}}
 const bg=new Audio('./assets/match-shadow-before-the-dawn-v1062.mp3');bg.volume=.23;bg.loop=true;
 function music(){if(settings.music&&!document.hidden&&!dead)void bg.play().catch(()=>{})}
 function visibility(){if(document.hidden)bg.pause();else music()}
 document.addEventListener('visibilitychange',visibility);music();
 host.innerHTML='<div class="battle-lab" id="lab-battle" style="--team:'+colors[s.players[0].faction]+'"><header class="combat-head"><div><span class="mini-label">SUITS · BATTLE LAB</span><h2 id="lab-round">Round 1 / 5</h2></div><button class="combat-exit" data-battle="exit" aria-label="Exit preview">×</button></header><div class="phase-strip" id="lab-phases" aria-label="Match phase"></div><div class="clock-strip"><div class="turn-line"><span class="turn-light"></span><strong id="lab-turn" role="status">Your turn</strong><small id="lab-stage">Combat</small></div><strong id="lab-clock">01:00</strong><div class="clock-track"><i id="lab-clock-fill"></i></div></div><div id="lab-combat" class="combat-core"><div id="lab-enemy" class="combat-player enemy"></div><div class="combat-arena"><section class="arena-zone"><div class="zone-caption"><span>ENEMY DEPLOYMENT</span><small id="lab-enemy-count"></small></div><div class="combat-cards" id="lab-field-1"></div></section><div class="arena-rule"><i></i><span>ENGAGEMENT</span><i></i></div><section class="arena-zone"><div class="zone-caption"><span>YOUR DEPLOYMENT</span><small id="lab-own-count"></small></div><div class="combat-cards" id="lab-field-0"></div></section></div><div id="lab-you" class="combat-player friendly"></div><div class="combat-hand"><div class="zone-caption"><span id="lab-hand-caption">YOUR HAND</span><small id="lab-hand-hint">TAP TO DEPLOY</small></div><div id="lab-hand" class="combat-cards hand-cards"></div></div></div><div id="lab-interlude" class="combat-interlude" hidden></div></div>';
 const $=id=>host.querySelector('#'+id);
 const patch=(id,markup)=>{const el=$(id);if(el.dataset.markup!==markup){el.innerHTML=markup;el.dataset.markup=markup}};
 const set=(id,t)=>{const e=$(id);if(e.textContent!==String(t))e.textContent=t};
 const phases=['Command','Draw','Prepare','Combat','Resolve'];
 const phaseLabel=()=>({combat:'Combat',resolve:'Resolve',command:'Command',prepare:'Prepare',end:'Complete'})[view];
 const stageSeconds=()=>view==='combat'?60:view==='command'?30:view==='prepare'?20:0;
 function resetClock(){clockUntil=Date.now()+stageSeconds()*1000;paintClock()}
 function paintClock(){if(dead)return;const n=stageSeconds()?Math.max(0,Math.ceil((clockUntil-Date.now())/1000)):0;
  const el=$('lab-clock');el.textContent=stageSeconds()?clockText(n):'—';el.dataset.level=stageSeconds()&&n<=5?'red':stageSeconds()&&n<=10?'amber':'normal';
  $('lab-clock-fill').style.width=(stageSeconds()?n/stageSeconds()*100:100)+'%';$('lab-clock-fill').style.background=el.dataset.level==='red'?'#ef8585':el.dataset.level==='amber'?'#ebc279':'var(--team)';
 }
  function player(i){
  const p=s.players[i],hp=p.life,foe=i===1,base=p.played.reduce((n,r)=>n+deployedValue(p,r),0);
  return '<div class="player-identity"><span class="team-emblem" style="color:'+colors[p.faction]+'">'+symbols[p.faction]+'</span><div class="player-text"><span class="player-label">'+(foe?'OPPONENT':'YOU')+'</span><strong>'+(foe&&config.difficulty==='OP'?'Carty · ':'')+display(p.faction)+'</strong></div>'+(!foe?'<aside class="hud-advice" aria-label="Carty tactical advice"><span class="hud-advice-name"><span aria-hidden="true">✦</span> CARTY SUGGESTS</span><p id="lab-tip" role="status"></p></aside>':'')+'<div class="player-score"><small>DEPLOYED</small><b>'+base+'</b></div></div><div class="player-metrics"><div class="life-line"><strong>'+hp+'</strong><small> HP</small><div class="life-track"><i style="width:'+100*hp/s.cfg.life+'%"></i></div></div><div class="cp-pill">'+(p.faction===PREDATOR?'STREAK '+(p.lossStreak||0):p.cp+' CP')+'</div></div>';
 }
 function fields(i){
  const p=s.players[i],n=deploymentLimit(p);
  return [...p.played.map(r=>card(r,p,'','field-card')), ...Array.from({length:Math.max(0,n-p.played.length)},(_,j)=>'<span class="lab-slot" aria-hidden="true"><span>0'+(p.played.length+j+1)+'</span></span>')].join('');
 }
 function paint(){
  if(dead)return;set('lab-round','ROUND '+s.round+' / '+s.cfg.rounds);set('lab-stage',phaseLabel());
  const phaseIndex={command:0,prepare:2,combat:3,resolve:4,end:4}[view];
  patch('lab-phases',phases.map((p,i)=>'<span class="phase-step '+(i===phaseIndex?'current':i<phaseIndex?'passed':'')+'" '+(i===phaseIndex?'aria-current="step"':'')+'><i></i>'+p+'</span>').join(''));
  const combat=view==='combat';$('lab-combat').hidden=!combat;$('lab-interlude').hidden=combat;
  $('lab-battle').dataset.turn=combat?(s.turn===0?'you':'enemy'):'phase';set('lab-turn',combat?(s.turn===0?'Your turn':'Opponent’s turn'):view==='resolve'?'Engagement resolved':view==='end'?'Match complete':view==='command'?'Choose your orders':'Prepare for combat');
  if(combat){for(const i of [0,1]){const id=i?'lab-enemy':'lab-you',el=$(id),p=s.players[i];if(!el.firstElementChild)patch(id,player(i));else{el.querySelector('.player-score b').textContent=p.played.reduce((n,r)=>n+deployedValue(p,r),0);el.querySelector('.life-line strong').textContent=p.life;el.querySelector('.life-track i').style.width=100*p.life/s.cfg.life+'%';el.querySelector('.cp-pill').textContent=p.faction===PREDATOR?'STREAK '+(p.lossStreak||0):p.cp+' CP'}}for(const i of [0,1]){patch('lab-field-'+i,fields(i));$('lab-field-'+i).style.setProperty('--count',Math.max(1,deploymentLimit(s.players[i])))}
   const prompt=tacticalTip({round:s.round,rounds:s.cfg.rounds,own:s.players[0],enemy:{faction:s.players[1].faction,played:s.players[1].played,life:s.players[1].life,cp:s.players[1].cp},turn:s.turn}).replace(/^Carty suggests: /,'');
   fadeUpdate($('lab-tip'),prompt,(el,v)=>el.textContent=v,()=>!reduce());
   set('lab-enemy-count',s.players[1].hand.length+' cards hidden');set('lab-own-count',s.players[0].played.length+' / '+deploymentLimit(s.players[0]));
   const p=s.players[0],enabled=s.turn===0&&!locked&&s.phase==='play';set('lab-hand-caption','YOUR HAND · '+p.hand.length);set('lab-hand-hint',s.turn===0?'TAP TO DEPLOY':'WAITING');
   patch('lab-hand',p.hand.map(r=>card(r,p,enabled&&canDeployRank(p,r)?'deploy':'','hand-card')).join(''));$('lab-hand').style.setProperty('--count',Math.max(1,p.hand.length));if(s.turn===0&&enabled)$('lab-hand').classList.add('available');else $('lab-hand').classList.remove('available');
  }else paintInterlude();
  paintClock();
 }
 function report(){
  const r=s.result;const title=r.scores[0]===r.scores[1]?'ENGAGEMENT TIED':r.scores[0]>r.scores[1]?'ENGAGEMENT WON':'ENGAGEMENT LOST';
  const entries=[['Card values','base'],['Faction bonus','faction'],['CP bonus','upgrade'],['Small Straight','smallStraight'],['Total score','total']].filter(([n,k])=>k!=='smallStraight'||r.details.some(d=>d[k]));
  const rows=entries.map(([n,k])=>'<tr'+(k==='total'?' class="total"':'')+'><th scope="row">'+n+'</th>'+r.details.map(d=>'<td>'+(d[k]??0)+'</td>').join('')+'</tr>').join('');
  return '<div class="report-head"><span class="mini-label">ENGAGEMENT '+r.round+' · POINT BREAKDOWN</span><h2>'+title+'</h2><div class="report-score"><div><small>YOU</small><strong>'+r.scores[0]+'</strong></div><span>:</span><div><small>OPPONENT</small><strong>'+r.scores[1]+'</strong></div></div><p>'+ (r.damage[0]?'−'+r.damage[0]+' HP to you':r.damage[1]?'−'+r.damage[1]+' enemy HP':'No damage dealt')+'</p></div><table class="lab-math"><thead><tr><th>Score</th><th>You</th><th>Opponent</th></tr></thead><tbody>'+rows+'<tr><th>Damage blocked</th><td>'+r.blocked[0]+'</td><td>'+r.blocked[1]+'</td></tr><tr><th>Remaining HP</th><td>'+r.life[0]+'</td><td>'+r.life[1]+'</td></tr></tbody></table><div class="lab-actions"><button class="primary" data-battle="proceed">Proceed '+(s.phase==='end'?'to results':'to Command')+' →</button><small>Review the breakdown at your own pace.</small></div>';
 }
 function paintInterlude(){
  const p=s.players[0];
  if(view==='resolve')patch('lab-interlude',report());
  else if(view==='end')patch('lab-interlude','<div class="report-head end-report"><span class="mini-label">MATCH COMPLETE · PREVIEW</span><h2>'+ (s.winner===-1?'DRAW':s.winner===0?'VICTORY':'DEFEAT')+'</h2><div class="report-score"><div><small>YOU · HP</small><strong>'+p.life+'</strong></div><span>:</span><div><small>OPPONENT · HP</small><strong>'+s.players[1].life+'</strong></div></div><p>No XP or statistics were changed.</p></div><div class="lab-actions"><button class="primary" data-battle="exit">Back to match preparation</button></div>');
  else if(view==='command')patch('lab-interlude','<div class="interlude-heading"><span class="mini-label">NEXT ENGAGEMENT</span><h2>Command center</h2><p>Spend or save your '+p.cp+' CP.</p></div><div class="command-list">'+shopFor(p.faction).map(a=>'<button class="command-option" data-battle="ability" data-ability="'+a.id+'" '+(a.cost>p.cp?'disabled':'')+' aria-pressed="'+(choice===a.id)+'"><div><b>'+escape(a.name)+'</b><small>'+escape(a.desc)+'</small></div><span>'+a.cost+' CP</span></button>').join('')+'<button class="command-option" data-battle="save" aria-pressed="'+(choice===null)+'"><b>Save CP</b><span>0 CP</span></button></div><div class="lab-actions"><button class="primary" data-battle="confirm">Confirm &amp; draw →</button></div>');
  else if(view==='prepare')patch('lab-interlude','<div class="interlude-heading"><span class="mini-label">CARDS DRAWN</span><h2>Prepare for combat</h2><p>'+ (p.remaining?'Preview automatically prepares targeted or exchange abilities when you continue.':'Your next hand is ready.')+'</p></div><div class="combat-cards prepare-hand" style="--count:'+Math.max(1,p.hand.length)+'">'+p.hand.map(r=>card(r,p)).join('')+'</div><div class="lab-actions"><button class="primary" data-battle="ready">Begin engagement →</button></div>');
 }
 function enter(nextView){const before=view;if(before!==nextView)fadeAway($(before==='combat'?'lab-combat':'lab-interlude'),()=>!reduce());view=nextView;resetClock();paint();if(before!==view)fadeIn($(view==='combat'?'lab-combat':'lab-interlude'),()=>!reduce())}
 function resolved(){if(dead||roundReport===s.round)return;roundReport=s.round;locked=true;set('lab-turn','Calculating score…');paintClock();endTimer=setTimeout(()=>{if(dead)return;locked=false;enter('resolve');sound('engagement-debrief-v1073.mp3',.5)},reduce()?0:340)}
 async function deploy(i,rank,source){
  if(dead||locked||view!=='combat'||s.phase!=='play'||s.turn!==i||!s.players[i].hand.includes(rank)||!canDeployRank(s.players[i],rank))return;
  locked=true;const p=s.players[i],target=$('lab-field-'+i).children[p.played.length];let ghost=null;
  // Keep the flying card visible until the actual deployed card has been painted.
  if(target&&!reduce()){
   const to=target.getBoundingClientRect(),from=source?.getBoundingClientRect()??$('lab-enemy').getBoundingClientRect();
   ghost=document.createElement('div');ghost.className='battle-flight';ghost.innerHTML=card(rank,p);const x=source?from.left:to.left,y=source?from.top:from.bottom;
   Object.assign(ghost.style,{left:x+'px',top:y+'px',width:(source?from.width:to.width)+'px',height:(source?from.height:to.height)+'px'});document.body.append(ghost);if(source)source.style.visibility='hidden';
   try{const sx=to.width/(source?from.width:to.width),sy=sx;const motion=ghost.animate([{transform:'translate(0,0) scale(1)',opacity:1},{offset:.2,transform:'translate(0,-7px) scale(1.035)',opacity:1},{transform:'translate('+(to.left-x)+'px,'+(to.top-y)+'px) scale('+sx+','+sy+')',opacity:1}],{duration:220,easing:'cubic-bezier(.2,.78,.23,1)',fill:'forwards'});await motion.finished}catch{await wait(220)}
  }
  if(dead){ghost?.remove();return}
  const ok=play(s,i,rank);if(ok)sound(rank===DRONE?'drone-deploy-v1063.mp3':rank===DEMON?'demon-deploy-v1063.mp3':'card-deploy-v1078.mp3',.45);
  locked=false;paint();ghost?.remove();if(source?.isConnected)source.style.visibility='';
  if(s.phase!=='play'){resolved();return}scheduleBot();
 }
 function botPick(){
  const p=s.players[1],legal=p.hand.filter(r=>canDeployRank(p,r));
  if(!legal.length)return undefined;
  if(config.difficulty==='Recruit'&&Math.random()<.45)return legal[Math.floor(Math.random()*legal.length)];
  let candidate;try{candidate=config.difficulty==='OP'&&HUMAN.includes(s.players[0].faction)&&HUMAN.includes(p.faction)?chooseCard(s,1,'overpowered'):botCard(s,1)}catch{candidate=botCard(s,1)}return legal.includes(candidate)?candidate:legal.sort((a,b)=>value(b)-value(a))[0];
 }
 function scheduleBot(){clearTimeout(botTimer);if(!dead&&!locked&&view==='combat'&&s.phase==='play'&&s.turn===1)botTimer=setTimeout(()=>{const r=botPick();if(Number.isInteger(r))void deploy(1,r)},reduce()?160:460)}
 function nextCommand(){if(choice)buy(s,0,choice);const enemy=s.players[1],options=shopFor(enemy.faction).filter(a=>a.cost<=enemy.cp);if(options.length&&Math.random()<.75)buy(s,1,options[Math.floor(Math.random()*options.length)].id);next(s);sound('card-shuffle-v1068.mp3',.35);choice=null;enter('prepare')}
 function beginCombat(){botPrepare(s,0);botPrepare(s,1);if(!ready(s))return;enter('combat');if(s.phase!=='play')resolved();else scheduleBot()}
 function proceed(){if(view!=='resolve')return;if(s.phase==='end')enter('end');else{choice=null;enter('command')}}
 function timeout(){if(dead||locked)return;if(view==='combat'&&s.phase==='play'){clearTimeout(botTimer);for(let n=0;n<24&&s.phase==='play';n++){let p=s.players[s.turn],r=p.hand.filter(k=>canDeployRank(p,k)).sort((a,b)=>deployedValue(p,a)-deployedValue(p,b))[0];if(!Number.isInteger(r)||!play(s,s.turn,r))break}paint();if(s.phase!=='play')resolved();else scheduleBot()}else if(view==='command'){choice=null;nextCommand()}else if(view==='prepare')beginCombat()}
 const tick=setInterval(()=>{if(dead)return;paintClock();if(stageSeconds()&&Date.now()>=clockUntil)timeout()},200);
 function clicked(e){const b=e.target.closest('[data-battle]');if(!b||b.disabled||dead)return;e.stopPropagation();const act=b.dataset.battle;music();if(act==='exit'){onExit();return}if(locked)return;
  if(act==='deploy'||((act==='ability'||act==='save')&&b.getAttribute('aria-pressed')!=='true'))selectionHaptic(settings.haptics);
  if(act==='deploy'){sound('card-play-v1074.mp3',.25);void deploy(0,+b.dataset.rank,b)}else if(act==='proceed')proceed();else if(act==='ability'||act==='save'){choice=act==='ability'?b.dataset.ability:null;for(const option of host.querySelectorAll('.command-option'))option.setAttribute('aria-pressed',String(option.dataset.battle==='save'?choice===null:choice===option.dataset.ability))}else if(act==='confirm'&&view==='command')nextCommand();else if(act==='ready'&&view==='prepare')beginCombat();
 }
 host.addEventListener('click',clicked);paint();scheduleBot();
 return {destroy(){dead=true;clearInterval(tick);clearTimeout(botTimer);clearTimeout(endTimer);document.removeEventListener('visibilitychange',visibility);host.removeEventListener('click',clicked);bg.pause();for(const a of Object.values(sounds))a.pause();document.querySelectorAll('.battle-flight').forEach(n=>n.remove())}};
}
