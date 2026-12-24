import {printed} from './universal-abilities-v1155.mjs';
import {visibleCp,duelAbilityStatuses} from './cp-status-model-v1207.mjs';
import {equipped,modeAbilities,entitledDeck} from './deck-loadouts-v1156.mjs';
import {trace} from './match-replay-v1075.mjs';
import {ownedCatalog} from './arsenal-ownership-v1116.mjs';
// Server transport for the canonical SUITS core. Used by the private multiplayer canary.
import * as core from './suits-core.mjs';
import {activateAllIn,canActivateAllIn} from './all-in-v1044.mjs';
export const ONLINE_CORE_VERSION=core.CORE_VERSION;
const LIMITS={universal:20,command:30,prepare:20,recon:40,reaction:20,combat:60,sabotage:20,resolve:12};
const sideOK=i=>i===0||i===1;
const rankOK=r=>Number.isInteger(r);
function normalize(s){
 if(s.phase!=='prepare')return;
 for(let n=0;n<8;n++){
  if(s.discardReaction){const i=s.discardReaction.side;if(core.canUseSecondChance(s,i))return;if(!core.resolveSecondChance(s,i,false))throw Error('Reaction stalled');continue}
  const i=core.nextRecon(s);
  if(i===null)return;
  if(core.canResolveRecon(s,i))return;
  if(!core.refundRecon(s,i))throw Error('Recon refund stalled');
 }
 throw Error('Preparation stalled');
}
function stage(s){
 if(s.phase==='resolve'||(s.phase==='end'&&!s.finalProceedDone&&!s.endReason))return 'resolve';
 if(s.phase==='end')return 'end';
 if(s.phase==='shop')return 'command';
 if(s.phase==='prepare')return s.discardReaction?'reaction':core.nextRecon(s)!==null?'recon':'prepare';
 if(s.phase==='play')return s.universalPending?'universal':s.sabotagePending?'sabotage':'combat';
 throw Error('Invalid core phase');
}
function actors(s,st=stage(s)){
 if(st==='command')return [0,1].filter(i=>!s.choices[i]);
 if(st==='prepare')return [0,1].filter(i=>!s.prepared[i]);
 if(st==='recon')return [core.nextRecon(s)];
 if(st==='reaction')return [s.discardReaction.side];
 if(st==='universal')return [s.universalPending.side];
 if(st==='sabotage')return [s.sabotagePending.target];
 if(st==='combat')return [s.turn];
 if(st==='resolve')return [0,1].filter(i=>!s.clock.proceeded?.[i]);
 return [];
}
function sync(s,now,force=false){
 const st=stage(s),key=st+':'+s.round+(st==='combat'?':'+s.turn+':'+s.players.map(p=>p.played.length).join(','):st==='recon'||st==='reaction'||st==='sabotage'||st==='universal'?':'+actors(s,st)[0]:'');
 if(force||key!==s.clock.key){s.clock.stage=st;s.clock.key=key;s.clock.deadline=LIMITS[st]?new Date(now+LIMITS[st]*1000).toISOString():null;if(st==='resolve')s.clock.proceeded=[false,false];else delete s.clock.proceeded;}
}
function enterCommand(s){
 if(s.phase==='end'){s.finalProceedDone=true;return true}
 if(!core.beginCommand(s))return false;
 s.choices=[false,false];s.prepared=[false,false];return true;
}
function finishChoices(s,rng){if(s.choices.every(Boolean)){if(!core.next(s,rng))throw Error('Draw failed');s.prepared=[false,false];normalize(s)}}
function finishPrepared(s,rng){if(s.prepared.every(Boolean)){if(!core.ready(s,rng))throw Error('Ready failed')}}
export function startOnline(factions,{ranked=false,profiles=null,loadouts=null,aftonExpanded=false,universal=false,recallDeployment=false}={},rng=Math.random,now=Date.now()){
 if(!Array.isArray(factions)||factions.length!==2||factions.some(f=>!(ranked?core.factions:core.ALL_FACTIONS).includes(f)))throw Error('Invalid faction');
 const rules={...core.standardRules(),...(recallDeployment?{recallDeployment:true}:{}),aftonExpanded,universal,crystalCP:universal};if(Array.isArray(profiles)){rules.abilityAccess=factions.map((f,i)=>ownedCatalog(profiles[i],f,[...core.shopFor(f,rules),...(core.usesCP({faction:f})?[core.FULL_OFFENSIVE]:[]),...(f===core.INFILTRATION_FACTION?[core.INFILTRATION]:[])]).map(x=>x.id));}if(Array.isArray(loadouts)){rules.deckAbilities=loadouts.map((d,i)=>modeAbilities(entitledDeck(d,profiles?.[i]),'warfare'));rules.abilityAccess=rules.deckAbilities.map(ids=>[...ids]);rules.fullOffensive=true;}const s=core.start(factions,rules,rng);
 s.engineVersion=ONLINE_CORE_VERSION;s.ranked=ranked;s.choices=[false,false];s.prepared=[false,false];s.clock={misses:[0,0],resolveProceed:true};sync(s,now,true);return s;
}
export function onlineStatus(s){return s.phase==='end'&&s.clock.stage==='end'?'finished':'active'}
export function forfeitOnline(s,i,now=Date.now()){if(!sideOK(i)||s.engineVersion!==ONLINE_CORE_VERSION||s.phase==='end')return false;s.phase='end';s.winner=1-i;s.endReason='forfeit';trace(s,'match-end');sync(s,now,true);return true;}
export function applyOnlineAction(s,i,b,rng=Math.random,now=Date.now()){
 if(!sideOK(i)||!b||s.engineVersion!==ONLINE_CORE_VERSION||s.clock.stage==='end'||(s.clock.deadline&&Date.parse(s.clock.deadline)<=now))return false;
 const st=stage(s);
 if(b.action==='recall-deploy'){
  const m=s.recallDeployment,deadline=s.clock.deadline;
  if(st!=='combat'||!m?.originalDeadline||Date.parse(m.originalDeadline)<=now||!core.recallDeployedCard(s,i))return false;
  sync(s,now);s.clock.deadline=new Date(Math.min(Date.parse(deadline),Date.parse(m.originalDeadline))).toISOString();return true;
 }
 if(!actors(s,st).includes(i))return false;
 let ok=false;
 if(st==='resolve'&&b.action==='resolve-proceed'&&b.round===s.round){s.clock.proceeded[i]=true;trace(s,'resolve-proceed',i);ok=true;if(s.clock.proceeded.every(Boolean))enterCommand(s)}
 else if(st==='command'&&b.action==='shop'&&(b.ability===null||typeof b.ability==='string')){ok=b.ability===null||core.buy(s,i,b.ability,b.slots);if(ok){if(b.ability===null)trace(s,'save-cp',i);s.choices[i]=true;finishChoices(s,rng)}}
 else if(st==='recon'&&b.action==='recon'&&rankOK(b.ownRank)&&rankOK(b.enemyRank)&&(b.sabotage===undefined||typeof b.sabotage==='boolean')){ok=core.applyRecon(s,i,b.ownRank,b.enemyRank,b.sabotage===true);if(ok)normalize(s)}
 else if(st==='reaction'&&b.action==='second-chance'&&typeof b.recover==='boolean'){ok=core.resolveSecondChance(s,i,b.recover);if(ok)normalize(s)}
 else if(st==='prepare'&&b.action==='prepare'&&rankOK(b.rank)){ok=core.prepare(s,i,b.rank,b.other,rng)}
 else if(st==='prepare'&&b.action==='full-offensive'){ok=core.activateFullOffensive(s,i,b.length)}
 else if(st==='prepare'&&b.action==='ready'){s.prepared[i]=true;trace(s,'ready',i);ok=true;finishPrepared(s,rng)}
 else if(st==='combat'&&b.action==='play'&&rankOK(b.rank)){ok=core.play(s,i,b.rank,rng,b.rank,b.handIndex);if(ok&&s.recallDeployment?.side===i)s.recallDeployment.originalDeadline=s.clock.deadline}
 else if(st==='combat'&&b.action==='swap2'){ok=core.useInfiltration(s,i)}
 else if(st==='combat'&&b.action==='all-in'){ok=activateAllIn(s,i)}
 else if(st==='universal'&&b.action==='universal-choice'){ok=core.chooseUniversal(s,i,b.slot,b.other)}
 else if(st==='sabotage'&&b.action==='sabotage-discard'&&rankOK(b.slot)){ok=core.chooseSabotageDiscard(s,i,b.slot)}
 if(!ok)return false;
 s.clock.misses[i]=0;sync(s,now);return true;
}
export function advanceOnlineClock(s,now=Date.now(),rng=Math.random){
 if(!s.clock.deadline||Date.parse(s.clock.deadline)>now)return false;
 const st=stage(s),pending=actors(s,st);
 if(st==='resolve'){enterCommand(s);sync(s,now,true);return true}
 if(!pending.length)throw Error('No pending actor');
 delete s.recallDeployment;
 for(const i of pending){s.clock.misses[i]++;trace(s,'timeout',i);}
 const forfeits=pending.filter(i=>s.clock.misses[i]>=3);
 if(forfeits.length){s.phase='end';s.winner=forfeits.length===2?-1:1-forfeits[0];s.endReason='inactivity';trace(s,'match-end');sync(s,now,true);return true}
 if(st==='command'){for(const i of pending)s.choices[i]=true;finishChoices(s,rng)}
 else if(st==='recon'){if(!core.botRecon(s,pending[0]))throw Error('Automatic Recon failed');normalize(s)}
 else if(st==='reaction'){if(!core.resolveSecondChance(s,pending[0],false))throw Error('Automatic reaction failed');normalize(s)}
 else if(st==='prepare'){for(const i of pending)s.prepared[i]=true;finishPrepared(s,rng)}
 else if(st==='universal'){if(!core.botUniversal(s))throw Error('Automatic universal choice failed')}
 else if(st==='sabotage'){const i=pending[0];if(!core.chooseSabotageDiscard(s,i,core.botSabotageSlot(s,i)))throw Error('Automatic sabotage failed')}
 else if(st==='combat'){
  // Auto-deploy only the timed-out player's card; never play for an active opponent.
  const i=pending[0],p=s.players[i],r=p.hand.filter(r=>core.canDeployRank(p,r)).sort((a,b)=>core.value(a)-core.value(b)||a-b)[0];
  if(!rankOK(r)||!core.play(s,i,r,rng))throw Error('Automatic deployment failed');
 }
 sync(s,now,true);return true;
}
// Explicit allowlist. Hidden hands and decks never leave the server except paid Recon.
export function onlineView(s,i,now=null){
 if(!sideOK(i))throw Error('Invalid player');
 const p=s.players[i],o=s.players[1-i],st=stage(s),mine=actors(s,st).includes(i);
 const recon=st==='recon'&&mine?{enemyHand:[...o.hand],canSabotage:core.canArmSabotage(s,i,2)}:undefined;
 const reaction=st==='reaction'&&mine?{rank:s.discardReaction.rank}:undefined;
 const universalReaction=st==='universal'&&mine?structuredClone(s.universalPending):undefined;
 const sacrifice=st==='sabotage'&&mine?{slots:core.sabotageSlots(s,i)}:undefined;
 return {...(st==='combat'&&s.recallDeployment?.originalDeadline&&(now===null||Date.parse(s.recallDeployment.originalDeadline)>now)?{recallDeployment:core.recallDeploymentView(s,i)}:{}),cpStatuses:duelAbilityStatuses(s,i),universalEvents:s.phase!=="shop"?structuredClone(s.universalEvents??[]):[],engineVersion:s.engineVersion,round:s.round,turn:s.turn,phase:s.phase,clock:{stage:st,resolveProceed:true,deadline:s.clock.deadline,misses:[...s.clock.misses],proceeded:s.clock.proceeded?[...s.clock.proceeded]:undefined},cfg:{cpEconomy:s.cfg.cpEconomy,fogOfWar:!!s.cfg.fogOfWar,smallStraightBonus:s.cfg.smallStraightBonus,aftonStraight:s.cfg.aftonStraight,phasedRounds:true},aftonEvents:s.aftonEvents,mimicEvents:s.mimicEvents?.map(x=>({type:x.type,side:x.side,slot:x.slot,enemySlot:x.enemySlot,value:x.value})),infiltrationSwap:s.infiltrationSwap,ranked:s.ranked,winner:s.winner,endReason:s.endReason,choices:[...s.choices],prepared:[...s.prepared],actionRequired:mine,recon,reaction,sacrifice,universalReaction,warp:s.cfg.universal===true&&s.phase!=='shop'&&(s.players.some(p=>p.ability==='warp-world')||s.phase==='resolve'&&s.result?.warp),canFullOffensive:st==='prepare'&&mine&&core.canFullOffensive(s,i),offensiveOptions:st==='prepare'&&mine?core.offensiveOptions(s,i):[],canAllIn:st==='combat'&&mine&&canActivateAllIn(s,i),result:s.result?structuredClone(s.result):null,players:s.players.map((q,j)=>({faction:q.faction,life:q.life,cp:visibleCp(s,q,j,i,duelAbilityStatuses(s,i)),played:[...q.played],handCount:q.hand.length,deploymentLimit:j!==i&&q.ability==="full-offensive"&&q.played.length<=3?3:core.deploymentLimit(q),fieldValues:s.cfg.universal?q.played.map((r,k)=>core.deployedValue(q,r,k)):q.fieldValues?[...q.fieldValues]:undefined,pendingCopies:q.pendingCopies?.filter(k=>Number.isInteger(k)&&k>=0&&k<q.played.length),lossStreak:q.lossStreak,alienTier:q.alienTier,extraPlayTriggers:q.extraPlayTriggers,swarmActive:s.phase==='play'&&q.ability===core.SWARM&&(j===i||q.played.some(r=>printed(r)===core.DRONE)),...(j===i?{hand:[...p.hand],legalRanks:st==='combat'&&mine?p.hand.filter(r=>core.canDeployRank(p,r)):[],infiltrationRefunded:!!p.infiltrationRefunded,swarmRefunded:!!p.swarmRefunded,intelInitial:p.intelInitial,discard:[...p.discard],ability:p.ability,target:p.target,remaining:p.remaining,revealed:[...p.revealed],universalDiscard:st==='command'&&s.cfg.universal?core.universalDiscardPool(s,i):[],shop:st==='command'?[...core.shopFor(p.faction,s.cfg),...[core.infiltrationShop(s,i)].filter(Boolean),...core.universalShop(s,i)].filter(x=>equipped(s,i,x.id)).map(x=>({...x,owned:x.universal||!Array.isArray(s.cfg.abilityAccess?.[i])||s.cfg.abilityAccess[i].includes(x.id)})):[],infiltrationTarget:core.infiltrationTarget(s,i),sabotageArmed:!!p.sabotageArmed}: {})}))};
}
