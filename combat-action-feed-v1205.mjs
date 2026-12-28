// Presentation only. These stories are read from actual public game effects,
// not from guessed changes to hidden hands or deck order.
import {showActionScene,mountReactionAction} from './combat-action-v1203.mjs?v=1215';
import {duelAbilityStatuses,cpName} from './cp-status-model-v1207.mjs?v=1215';
import {printed,zombie,UNIVERSAL} from './universal-abilities-v1155.mjs';
import {shopFor,DRONE,FULL_OFFENSIVE,INFILTRATION,UNDYING_ROOTS,SHARE_THE_WEALTH,VERD_DISCARD_ABILITIES} from './engine-v1109.mjs';

const special=Object.fromEntries([FULL_OFFENSIVE,INFILTRATION,UNDYING_ROOTS,SHARE_THE_WEALTH,...VERD_DISCARD_ABILITIES,{id:'all-in',name:'All In',desc:'Three low-value cards gain +15 score; if the opponent survives, you lose the match.'},{id:'systems-sabotage',name:'Systems Sabotage',desc:'The opponent must sacrifice a deployed card before scoring.'}].map(a=>[a.id,a]));
const titleCase=id=>String(id??'').split('-').map(s=>s.charAt(0).toUpperCase()+s.slice(1)).join(' ');
const who=i=>i===0?'Your':'Enemy';
const owner=i=>i===0?'Your':'Enemy';
export function createActionFeed({label=String,abilityName}={}){
 const tracked=new WeakMap();
 const card=r=>label(printed(r));
 return function collect(s){
  if(!s?.players)return [];
  // beginCommand advances the round before next() clears the previous logs.
  // Do not consume or replay stale events under the new round's dedupe keys.
  if(s.phase==='shop'&&s.result&&s.result.round!==s.round)return [];
  let memory=tracked.get(s);
  if(!memory||memory.round!==s.round){memory={round:s.round,seen:new Set,publicSeen:new Set};tracked.set(s,memory)}
  const stories=[];
  const catalog=(id,i)=>UNIVERSAL.find(a=>a.id===id)||shopFor(s.players[i]?.faction,s.cfg).find(a=>a.id===id)||special[id];
  const name=(id,i)=>abilityName?.(s.players[i],id)||catalog(id,i)?.name||titleCase(id);
  const add=(key,side,kind,title,detail,result='',extra={})=>{
   if(memory.seen.has(key))return;
   memory.seen.add(key);
   stories.push({side,kind,title,detail,result,...extra});
  };
  const list=(key,rows,fn)=>(rows||[]).forEach((e,k)=>fn(e,key+':'+k));
  const eventSide=e=>e.actor??e.side;
  const costFor=(i,id)=>s.trace?.events?.findLast(e=>e.round===s.round&&e.side===i&&e.ability===id&&['purchase','tactic'].includes(e.kind)&&Number.isFinite(e.cost))?.cost;
  // Warp World must be disclosed before either player chooses a deployment,
  // even if another ability was selected on the same command phase.
  if(['prepare','play'].includes(s.phase)){
   const warp=s.players.map((p,i)=>p.ability==='warp-world'?i:-1).filter(i=>i!==-1);
   if(warp.length)add('warp',warp[0],'warp-world',warp.length===2?'Both players activated Warp World':who(warp[0])+' Warp World activated','The scoring rule is reversed this engagement.','LOWEST TOTAL SCORE WINS',{cost:warp.length===1?costFor(warp[0],'warp-world'):undefined,hold:2500});
   for(const [i,p] of s.players.entries()){
    const id=p.ability;
    if(p.allInCards&&(i===0||p.allInCards.length))add('all-in:'+i,i,'all-in',who(i)+' All In activated',special['all-in'].desc,'+15 possible score');
    // Purchases are not actions; your own selected ability remains in the command HUD.
   }
  }
  list('trace',s.trace?.events?.filter(e=>e.round===s.round),(e,k)=>{
   if(e.side===0&&e.kind==='ability-refund')add(k,e.side,'refund',who(e.side)+' '+name(e.ability,e.side)+' refunded','The ability could not legally resolve.',Number.isFinite(e.cost)?e.cost+' CP returned':'CP returned.');
   if(e.side===0&&e.kind==='prepare'){
    const detail=({retreat:'Exchanged a card before combat.',resource:'Exchanged a card before combat.',recall:'Recovered a discarded card in exchange for a hand card.',mutation:'A card was selected for a +2 score bonus if deployed.',overclock:'A card was selected for a +4 score bonus if deployed.'})[e.ability];
    if(detail)add(k,e.side,'prepare-effect',who(e.side)+' '+name(e.ability,e.side)+' prepared',detail,'');
   }
  });
  list('afton',s.aftonEvents,(e,k)=>{
   if(e.type==='reckoning')add(k,e.side,'reckoning',who(e.side)+' Reckoning '+(e.hit?'resolved':'missed'),e.hit?owner(1-e.side)+' '+card(e.rank)+' was sacrificed.':'No eligible card. ',e.hit?'−'+e.damage+' HP':'No damage dealt.');
   if(e.type==='assassin')add(k,e.side,'assassin',who(e.side)+' Assassin activated',owner(1-e.side)+' '+card(e.rank)+' was removed.','Permanently removed from this match');
   if(e.type==='countermeasure')add(k,e.side,'countermeasure',who(e.side)+' Countermeasure activated',name(e.effect,1-e.side)+' was cancelled.','The card retains its base value.');
  });
  list('recon',s.reconLog,(e,k)=>{
   add(k,e.side,'advanced-recon',who(e.side)+' Advanced Recon resolved',owner(e.side)+' '+card(e.ownRank)+' and '+owner(1-e.side).toLowerCase()+' '+card(e.opposingRank)+' were discarded.','No replacement cards drawn.');
   if(e.recovered)add(k+':recovered',1-e.side,'second-chance',who(1-e.side)+' Second Chance activated','Traded a 2 to recover '+card(e.opposingRank)+'.','Card returned to hand.');
  });
  for(const [i,p] of s.players.entries()){
   if(i===0&&p.reconRefunded)add('recon-refund:'+i,i,'refund',who(i)+' Advanced Recon refunded','Not enough cards to resolve the ability.','CP returned.');
  }
  list('universal',s.universalEvents,(e,k)=>{
   const i=eventSide(e),n=name(e.kind,i);
   if(e.miss){add(k,i,e.kind,who(i)+' '+n+' — no target','No eligible battlefield target.','No card changed.');return}
   if(e.kind==='boomerang')add(k,i,e.kind,who(i)+' Boomerang activated',owner(e.target)+' '+card(e.rank)+(zombie(e.rank)?' was exiled.':' returned to hand.'),zombie(e.rank)?'Zombify card removed.':s.phase==='play'?'A different card must be deployed.':'Card returned to hand.',{returnSlot:e.slot,returnSide:e.target});
   else if(e.kind==='annex')add(k,i,e.kind,who(i)+' Annex activated',owner(i)+' '+card(e.rank)+' exchanged with '+owner(1-i).toLowerCase()+' '+card(e.other)+'.','Both cards change ownership for this match.');
   else if(e.kind==='shield-breaker')add(k,i,e.kind,who(i)+' Shield Breaker activated',owner(e.target)+' '+card(e.rank)+' lost combat value.',e.before+' → '+e.after+' · Exiled after scoring');
  });
  if(s.infiltrationSwap){const e=s.infiltrationSwap;add('infiltration',e.side,'infiltration',who(e.side)+' Infiltration activated','A 2 was exchanged for '+card(e.rank)+'.','Battlefield cards swapped.')}
  list('mimic',s.mimicEvents,(e,k)=>add(k,e.side,'mimic',who(e.side)+' Mimic ability activated',e.type==='copy'?'Copied a deployed card’s value.':'Exchanged combat values with an enemy card.','New combat value: '+e.value));
  for(const [i,p] of s.players.entries())list('extra-play:'+i,p.extraPlayTriggers,(e,k)=>add(k,i,e,who(i)+(e==='queen'?' Queen activated':' Drone swarm activated'),e==='queen'?'Drew a card and earned an extra deployment.':'Three Drones earned an extra deployment.','Additional deployment available.'));
  list('verd',s.verdDiscardLog,(e,k)=>add(k,e.side,e.ability,who(e.side)+' '+name(e.ability,e.side)+(e.refunded?' refunded':' activated'),e.refunded?'No eligible discard cards.':e.other!==undefined?card(e.rank)+' + '+card(e.other)+' fused.':card(e.rank)+' borrowed from the discard pile.',e.refunded?'CP returned.':e.points+' combat points'));
  list('symbiosis',s.symbiosisLog,(e,k)=>add(k,e.side,'symbiosis',who(e.side)+' Symbiosis sacrifice',card(e.rank)+' was sacrificed before scoring.','−'+e.points+' combat points'));
  list('sabotage',s.sabotageLog,(e,k)=>add(k,e.actor,'systems-sabotage',who(e.actor)+' Systems Sabotage '+(e.refunded?'refunded':'activated'),e.refunded?'No eligible enemy deployment.':owner(e.target)+' '+card(e.rank)+' was sacrificed. ',e.refunded?e.cost+' CP returned':'Removed · no replacement'));
  list('roots',s.undyingRootsLog,(e,k)=>add(k,e.side,'undying-roots',who(e.side)+' Undying Roots '+(e.refunded?'refunded':'activated'),e.refunded?'No eligible discard card.':card(e.rank)+' returned to the battlefield.',e.refunded?'CP returned.':e.restored?'Vacant deployment slot restored.':'Replaced '+card(e.replaced)+'.'));
  // Only reveal the actual boost once deployed; never expose an enemy's
  // selected hand card during preparation.
  const r=s.result?.round===s.round?s.result:null;
  if(!r&&s.phase==='play')for(const [i,p] of s.players.entries()){
   if(['overclock','mutation'].includes(p.ability)&&p.played.includes(p.target)){
    const gain=p.ability==='overclock'?4:2;
    add('bonus:'+i,i,'score-bonus',who(i)+' '+name(p.ability,i)+' activated',card(p.target)+' was deployed with a combat score boost.','+'+gain+' score');
   }
   if(p.ability==='swarm-ascendancy'&&p.played.some(x=>printed(x)===DRONE))add('swarm:'+i,i,'swarm-ascendancy',who(i)+' Swarm Ascendancy activated','Deployed Drones gain combat value.','7 points per Drone');
   if(p.ability===FULL_OFFENSIVE.id&&p.played.length>3)add('full-offensive:'+i,i,'full-offensive',who(i)+' Full Offensive activated','Additional deployments this engagement.',(p.offensiveLength??5)+'-card straight');
  }
  if(r){
   list('mass',r.massExtinction,(e,k)=>add(k,e.side,'mass-extinction',who(e.side)+' Mass Extinction activated','Direct damage to the opponent.','−'+e.damage+' HP'));
   list('wealth',r.shareTheWealth,(e,k)=>add(k,1-e.target,'share-the-wealth','Share the Wealth resolved',owner(e.target)+' hand drew '+e.drawn+' extra card(s).',e.removed+' cards permanently removed'));
   if(r.allIn)for(const [i,failed] of (r.allIn.failed||[]).entries())if(failed)add('all-in-failed:'+i,i,'all-in',who(i)+' All In failed','The opponent survived the engagement.','Match forfeited.');
   for(const [i,id] of (r.abilities||[]).entries()){
    if(!id)continue;
    const d=r.details?.[i];
    // Exclude Ghost from the CP bonus shown here; its specialized scene is separate.
    const gain=(d?.upgrade??0)-(r.ghostBonus?.[i]??0);
    if(gain>0)add('bonus:'+i,i,'score-bonus',who(i)+' '+name(id,i)+' resolved','Combat score increased.','+'+gain+' score');
   }
  }
  // Fill every remaining public CP outcome from the same status projection.
  // Existing richer card and reaction scenes keep priority and are never replayed.
  for(const row of duelAbilityStatuses(s,0)){
   if(row.actor===null||['ghost','reverse','reckoning'].includes(row.id))continue;
   const key=row.actor+':'+row.id;
   if(memory.publicSeen.has(key))continue;
   memory.publicSeen.add(key);
   const canonical=cpName(row.id).toLowerCase();
   if(stories.some(x=>x.side===row.side&&!/selected| armed/i.test(x.title)&&(x.title.toLowerCase().includes(canonical)||x.kind===row.id)))continue;
   const suffix=row.state==='active'?'activated':row.state==='missed'?'— no effect':row.state;
   add('public:'+key,row.side,row.id,who(row.side)+' '+cpName(row.id)+' '+suffix,row.detail,'',{cost:costFor(row.side,row.id)});
  }
  return stories;
 };
}

// One scene at a time, screen-reader announced, independent of board re-renders.
// No game state mutation. The caller controls clock and turn progression.
export function mountAbilityAction(story,{document:doc=globalThis.document,motion=true,accent,onComplete=()=>{}}={}){
 const scene=doc.createElement('div');scene.className='combat-action-scene ability-action-scene';
 if(accent&&scene.style)scene.style.setProperty('--accent',accent);
 scene.dataset.kind=story.kind;scene.dataset.side=String(story.side);scene.dataset.motion=motion?'on':'off';
 scene.setAttribute('role','status');scene.setAttribute('aria-live','polite');scene.setAttribute('aria-atomic','true');
 const add=(parent,tag,cls,content)=>{const e=doc.createElement(tag);e.className=cls;e.textContent=content;parent.append(e);return e};
 const panel=add(scene,'section','combat-action-panel','');
 const head=add(panel,'div','combat-action-head','');
 add(head,'h2','combat-action-title',story.title);
 if(Number.isFinite(story.cost))add(head,'span','combat-action-cost','−'+story.cost+' CP');
 add(panel,'p','ability-action-detail',story.detail);
 if(story.result)add(panel,'p','ability-action-result',story.result);
 const words=(story.detail+' '+(story.result||'')).trim().split(/\s+/).length;
 // Short stories clear quickly. Keep the pre-combat Warp World rule warning
 // and other explicit holds intact so the player can understand them.
 const hold=story.hold??Math.min(2150,Math.max(1350,800+words*65));
 const life=showActionScene(scene,{document:doc,motion,hold,onComplete});return Object.assign(life.cancel,{dismiss:life.dismiss});
}


// Nonblocking, match-scoped presentation. Game commands and timers never wait
// on an animation. Mount on the next paint, after the authoritative DOM update.
// A fresh round/navigation cancels stale feedback and does not invoke callbacks.
export function createActionQueue({publish=null,motion=()=>true,accent=()=>null,mount=(story,options)=>story.reaction?mountReactionAction(story.reaction,options):mountAbilityAction(story,options),schedule=cb=>setTimeout(cb,0),unschedule=clearTimeout}={}){
 let scope=null,pending=[],active=null,activeStory=null,scheduled=null,generation=0,activeAt=0,shortenTimer=null,lastPhase=null,blocked=false;
 function shorten(){if(!active?.dismiss||shortenTimer!==null)return;const token=generation;shortenTimer=setTimeout(()=>{shortenTimer=null;if(token===generation)active?.dismiss?.()},Math.max(0,520-(Date.now()-activeAt)))}
 function clear(){generation++;clearTimeout(shortenTimer);shortenTimer=null;if(scheduled!==null)unschedule(scheduled);scheduled=null;active?.();active=null;activeStory=null;pending=[];scope=null;lastPhase=null;blocked=false}
 function sync(next){if(scope!==next){clear();scope=next}}
 function pump(){
  if(blocked||active||scheduled!==null||!pending.length)return;
  const token=generation;
  scheduled=schedule(()=>{
   if(token!==generation)return;scheduled=null;if(blocked||!pending.length)return;
   if(publish){for(const story of pending.splice(0))publish(scope,story);return}
   const story=pending.shift();activeStory=story;activeAt=Date.now();active=mount(story,{motion:motion(),accent:accent(),onComplete:()=>{
    if(token!==generation)return;clearTimeout(shortenTimer);shortenTimer=null;active=null;activeStory=null;pump();
   }});if(pending.length)shorten();
  });
 }
 // The round title owns the center of the screen until its existing banner
 // ends. Pause presentation only: never wait for feedback to advance a turn.
 // If a scene is already entering, preserve it for display after the title.
 function block(next,value){
  sync(next);if(blocked===!!value)return;blocked=!!value;
  if(!blocked){pump();return}
  generation++;clearTimeout(shortenTimer);shortenTimer=null;
  if(scheduled!==null)unschedule(scheduled);scheduled=null;
  if(activeStory)pending.unshift(activeStory);
  active?.();active=null;activeStory=null;
 }
 function enqueue(next,stories){sync(next);if(!stories.length)return;pending.push(...stories);if(!publish&&pending.length>3){const warp=pending.find(x=>x.kind==='warp-world');pending=pending.slice(-3);if(warp&&!pending.includes(warp))pending=[warp,...pending.slice(-2)]}if(active&&pending.length)shorten();pump()}
 function settle(next){sync(next);if(publish){pump();return}pending=pending.filter(x=>x.returnSlot==null&&x.kind!=='boomerang');if(active)shorten()}
 function phase(next,value){sync(next);if(value!==lastPhase&&['resolve','end','reveal','finished'].includes(value))settle(next);lastPhase=value}
 return {sync,enqueue,clear,settle,phase,block};
}
// Multiplayer consumes ONLY the server-sanitized public CP projection.
// Initial snapshots (resume/reconnect) establish a baseline, not a replay.
export function createPublicActionFeed({includeActor=false}={}){
 let match=null,round=null,seen=new Set();
 return (id,r,rows=[])=>{
  const first=match!==id;
  if(first||round!==r){match=id;round=r;seen=new Set()}
  const stories=[];
  for(const row of rows){
   if(!row||!['active','resolved','refunded','missed'].includes(row.state))continue;
   const key=JSON.stringify([row.actor,row.id,row.state,row.detail]);if(seen.has(key))continue;
   seen.add(key);
   if(!first)stories.push({side:row.side===1?1:0,...(includeActor?{actor:row.actor}:{}),kind:row.id,title:row.title,detail:row.detail,result:''});
  }
  return stories;
 };
}
