import {recordCpEffect} from './cp-status-model-v1207.mjs';
import {REACTIONS} from './combat-reactions-v1202.mjs';
import {equipped} from './deck-loadouts-v1156.mjs';
import {UNIVERSAL,isUniversal,universalCatalog,discardChoices,chooseDiscard,printed,mapPrinted,tag,tagged,zombie,supported,modifiedValue,highestSlot,warpActive} from './universal-abilities-v1155.mjs';
import {cpPrice,pricedAbility,pricedCatalog,fogOfWarFor} from './cp-economy-v1122.mjs';
import {aftonStraightPoints,aftonHarmonyPoints,straightBotRank,straightRuns,expandedStraightLegal} from './afton-straight-v1118.mjs';
import {MIMICS,CRYSTALLINE,MIMIC_DECK,CRYSTAL_DECK,isNewRace,specialValue,resetGrowth as resetGrowthBase,grow as growBase,openingLegal,fieldValue,applyMimic,M4,M8,M12} from './new-races-v1109.mjs';
import {abilityAllowed,availableItems} from './adaptive-arsenal-v1105.mjs';
import {SYSTEMS_SABOTAGE} from './systems-sabotage-v1102.mjs';
import {trace} from './match-replay-v1075.mjs';
import {COUNTERMEASURE,ASSASSIN,counterCard,removeTargets} from './afton-abilities-v1072.mjs';
import {earnedSignature,recordSignaturePlay} from './signature-combos-v1045.mjs';
import {canPlayAllInCard,allInPoints,settleAllIn} from './all-in-v1044.mjs';
import {PREDATOR,PREDATOR_DECK,isPredator,predatorValue,predatorScore,nextPredatorStreak,canOpponentDiscardDeployed} from './predator-v1043.mjs';
import {discardWithRecovery,canRecoverDiscard,respondToDiscard} from './hand-disruption-v1040.mjs';
import {smallStraightPoints} from './small-straight-v1037.mjs';
import {SHARE_THE_WEALTH,beginShareTheWealth,settleShareTheWealth} from './share-the-wealth.mjs';
export {SHARE_THE_WEALTH};
// SUITS solo arena with Alien Collective and Predator decks.
export const factions=["Diamonds","Verd","Afton Down","Boffin"];
export const ALIEN="Alien Collective";
export const DRONE=106, DEMON=108, QUEEN=103;
export const HIVE_INTERFERENCE=Object.freeze({name:"Hive Interference",demons:2,awardCap:3});
const alienUnits=[DRONE,DEMON,QUEEN];
const alienValues={ [DRONE]:6,[DEMON]:8,[QUEEN]:3 };
const alienLabels={ [DRONE]:"Drone",[DEMON]:"Demon",[QUEEN]:"Queen" };
export const alienTiers=['scout','swarm','invasion','extinction'];
export function alienBonuses(cards,tier='scout',biomass=0){cards=cards.map(printed);
 const drones=cards.filter(r=>r===DRONE).length,demons=cards.filter(r=>r===DEMON).length,queen=cards.includes(QUEEN),enabled=tier!=='scout';
 const swarm=enabled?Math.max(0,drones-1):0,predatory=enabled&&demons>=2?2:0,hive=enabled&&queen?drones:0,evolution=['invasion','extinction'].includes(tier)?Math.min(tier==='extinction'?4:3,Math.floor((biomass+1)/2)+(tier==='extinction'&&biomass>=3?1:0)):0;
 const synergy=Math.min(tier==='extinction'?3:2,swarm+predatory+hive);
 return {swarm,predatory,hive,synergy,evolution,total:synergy+evolution};
}
const resetGrowth=r=>mapPrinted(r,resetGrowthBase),grow=r=>mapPrinted(r,growBase);
const alienDeck=[...Array(7).fill(DRONE),...Array(5).fill(DEMON),QUEEN];
const isAlien=p=>p.faction===ALIEN;
// usesCP remains the human-mechanics predicate; alien CP is deliberately separate.
export const usesCP=p=>!isAlien(p)&&!isPredator(p)&&!isNewRace(p);
export const earnsCP=(p,cfg={})=>(!isPredator(p)&&!isNewRace(p))||(p.faction===CRYSTALLINE&&cfg.crystalCP===true&&cfg.universal===true);
export const SWARM='swarm-ascendancy';
export const canDeployRank=(p,r)=>!(p.universalBlocked??[]).includes(r)&&openingLegal({...p,hand:(p.hand??[]).map(printed)},printed(r))&&expandedStraightLegal({...p,played:(p.played??[]).map(printed),hand:p.hand.map(printed)},printed(r))&&canPlayAllInCard(p,r)&&!(p.ability===SWARM&&printed(r)===DEMON);
export const deployedValue=(p,r,slot)=>{const v=slot!=null&&p.fieldValues?.[slot]!=null?p.fieldValues[slot]:value(r)+(p.ability===SWARM&&printed(r)===DRONE?1:0);return slot!=null&&p.universalHalf?.includes(slot)?Math.floor(v/2):v};
const asymmetricMatch=s=>s.players.some(p=>!usesCP(p));
const roundRandom=new WeakMap();
export const defaults={life:15,rounds:5,hand:5,income:5,damagePerPoint:1,infiltration:false,alienTier:"scout",fullOffensive:false,phasedRounds:false};
const item=(id,name,cost,desc)=>({id,name,cost,desc});
export const shops={
[ALIEN]:[item(SWARM,'Swarm Ascendancy',4,'Drones score 7 this engagement. Demons cannot deploy. Refunded if fewer than three legal cards remain at combat start.')],
Diamonds:[item("retreat","Tactical Retreat",2,"Exchange one card before deployment."),item("shield","Fortification",4,"Absorb 3 damage."),item("recall","Veteran Recall",5,"Recover a discarded card, replacing one in hand."),item("elite","Elite Forces",10,"+5 score."),item("iron","Iron Fortress",15,"Absorb up to 10 damage.")],
Verd:[item("mutation","Mutation",2,"Select a card to gain +2 score if deployed."),item("growth","Rapid Growth",4,"Draw one extra card."),item("overgrowth","Overgrowth",5,"Double your ascending bonus."),item("predatory","Predatory Instinct",10,"+6 score."),item("apex","Apex Evolution",15,"+3 per deployed card.")],
"Afton Down":[item("regen","Regeneration",2,"Restore 2 HP."),COUNTERMEASURE,item("harmony","Collective Harmony",5,"Completed straights gain an additional +3 score."),item("restore","Restoration",10,"Restore 6 HP."),ASSASSIN],
Boffin:[item("surveil","Surveillance",2,"Reveal one random enemy card."),item("analysis","Data Analysis",4,"Reveal three random enemy cards."),item("overclock","Overclock",5,"Select a card to gain +4 score if deployed."),item("advanced","Advanced Recon",10,"After the draw, reveal the enemy hand and choose one card to discard from each hand. No immediate replacements."),item("singularity","Singularity",15,"Double highest deployed card value.")]};
export const RECKONING=Object.freeze({id:'reckoning',name:'Reckoning',cost:6,resolution:'defender-sacrifice',desc:'After refill, the opponent must reveal and discard one 3, 4 or 5 of their choice and lose HP equal to its rank. If they have none, the ability misses and CP is spent.'});
export const shopFor=(f,cfg)=>pricedCatalog([...(shops[f]||[]),...(f==='Afton Down'&&cfg?.reckoning===true?[RECKONING]:[])],cfg);
export function resolveReckoning(s){
 if(s.cfg.reckoning!==true)return;
 for(const [side,p] of s.players.entries()){
  delete p.reckoningRank;
  if(p.faction!=='Afton Down'||p.ability!==RECKONING.id)continue;
  // Solo playtest: the defending AI sacrifices the lowest eligible rank to minimize HP loss.
  // No attacker-side rank choice and no revelation of other cards.
  const foe=s.players[1-side],rank=[3,4,5].find(r=>foe.hand.includes(r)),index=foe.hand.indexOf(rank),hit=index>=0;
  const damage=hit?Math.min(foe.life,rank):0;
  if(hit){foe.hand.splice(index,1);foe.discard.push(rank);foe.life=Math.max(0,foe.life-rank)}
  (s.aftonEvents??=[]).push({type:'reckoning',side,...(hit?{rank}:{}),hit,damage});
  trace(s,hit?'remove-card':'tactic',side,{rank,ability:RECKONING.id});
 }
}
export const FULL_OFFENSIVE={id:'full-offensive',name:'Full Offensive',cost:10,desc:'From round 3, spend 10 CP before your first deployment if your five-card hand is a straight. Deploy all five.'};
export function isStraight(hand){return hand.length===5&&hand.every(r=>Number.isInteger(r)&&r>=2&&r<=14)&&[...hand].sort((a,b)=>a-b).every((r,i,a)=>!i||r===a[i-1]+1)}
export function offensiveOptions(s,i){
 const p=s?.players?.[i];if(!p||!s.cfg.fullOffensive||!(s.cfg.phasedRounds?s.phase==='prepare':s.phase==='play'&&s.turn===i)||!usesCP(p)||p.played.length||p.ability)return [];
 if(s.cfg.aftonExpanded&&p.faction==='Afton Down')return [{length:5,cost:10,name:'Five-card straight'},{length:4,cost:5,name:'Four-card straight'}].filter(o=>equipped(s,i,'afton-straight-'+o.length)&&p.cp>=o.cost&&straightRuns([],p.hand.map(printed),o.length).length);
 const cost=cpPrice(s.cfg,FULL_OFFENSIVE.id,FULL_OFFENSIVE.cost);
 return equipped(s,i,FULL_OFFENSIVE.id)&&abilityAllowed(s,i,FULL_OFFENSIVE.id)&&s.round>=3&&p.cp>=cost&&isStraight(p.hand)?[{length:5,cost,name:'Full Offensive'}]:[];
}
export function canFullOffensive(s,i,length){return offensiveOptions(s,i).some(o=>length===undefined||o.length===length)}
export function activateFullOffensive(s,i,length){const o=offensiveOptions(s,i).find(o=>length===undefined||o.length===length);if(!o)return false;const p=s.players[i];p.cp-=o.cost;p.ability=FULL_OFFENSIVE.id;p.concealedCommand={id:FULL_OFFENSIVE.id,cost:o.cost,round:s.round};if(s.cfg.aftonExpanded&&p.faction==='Afton Down')p.offensiveLength=o.length;trace(s,"tactic",i,{ability:FULL_OFFENSIVE.id,cost:o.cost,length:o.length});return true}
export const INFILTRATION_FACTION='Afton Down';
const ownsInfiltration=p=>p?.faction===INFILTRATION_FACTION;
export const INFILTRATION={id:'infiltration',name:'Infiltration',cost:10,desc:'On a reply, deploy a 2 from your pre-round hand to swap it with the enemy card that just landed.'};
function operationEnabled(s,round){return s.cfg.infiltration&&round>=3}
export function infiltrationShop(s,i){
 if(!s?.players?.[i]||!s.cfg.infiltration||!abilityAllowed(s,i,INFILTRATION.id)||!ownsInfiltration(s.players[i])||s.phase!=='shop')return null;
 const p=s.players[i],round=s.cfg.phasedRounds?s.round:s.round+1;
 const reason=!operationEnabled(s,round)?'Available from Round 3.':(s.cfg.phasedRounds?s.leader:1-s.leader)===i?'Opponent must lead this engagement.':p.cp<cpPrice(s.cfg,INFILTRATION.id,INFILTRATION.cost)?'Need '+cpPrice(s.cfg,INFILTRATION.id,INFILTRATION.cost)+' CP.':p.pending?'One purchase per round.':'';
 return {...pricedAbility(INFILTRATION,s.cfg),reason};
}
export function canArmInfiltration(s,i){return false}
export function armInfiltration(s,i){if(!canArmInfiltration(s,i))return false;const p=s.players[i];p.cp-=cpPrice(s.cfg,INFILTRATION.id,INFILTRATION.cost);p.ability=INFILTRATION.id;p.infiltrationReady=true;return true}
export function beginCommand(s){if(!s.cfg.phasedRounds||s.phase!=='resolve')return false;s.round++;s.leader=1-s.leader;s.turn=s.leader;s.phase='shop';return true}
export function infiltrationTarget(s,i){
 const p=s?.players?.[i],opp=s?.players?.[1-i];
 if(s.symbiosisPending||s.sabotagePending||!p||!opp||!abilityAllowed(s,i,INFILTRATION.id)||!ownsInfiltration(p)||!operationEnabled(s,s.round)||s.phase!=='play'||s.turn!==i||s.leader===i||p.ability!==INFILTRATION.id||!p.infiltrationReady||p.allInCards||!p.hand.includes(2)||p.played.length>=3||opp.played.length<=p.played.length||s.lastDeployment?.side!==1-i)return null;
 const slot=opp.played.length-1;
 return {rank:opp.played[slot],slot};
}
export function useInfiltration(s,i){
 const target=infiltrationTarget(s,i);
 if(!target)return false;
 const p=s.players[i],opp=s.players[1-i],ownSlot=p.played.length;
 p.infiltrationReady=false;
 trace(s,"infiltration",i,{rank:2,otherRank:target.rank,slot:target.slot,ability:"infiltration"});
 if(trackedCounter(s,i,"infiltration",2))return play(s,i,2);
 s.infiltrationSwap={side:i,ownSlot,enemySlot:target.slot,rank:target.rank};
 if(isAlien(opp))opp.infiltrationLost={slot:target.slot,rank:target.rank};
 // Transfer any temporary numeric override with the physically swapped card.
 if(opp.fieldValues?.[target.slot]!=null){(p.fieldValues??=[])[ownSlot]=opp.fieldValues[target.slot];delete opp.fieldValues[target.slot];}
 if(opp.pendingCopies)opp.pendingCopies=opp.pendingCopies.filter(k=>k!==target.slot);
 opp.played[target.slot]=2;
 return play(s,i,2,undefined,target.rank);
}
function physicalOwner(s,i,k){const swap=s.infiltrationSwap;return swap&&((swap.side===i&&swap.ownSlot===k)||(swap.side!==i&&swap.enemySlot===k))?1-i:i}
function ownerDiscards(s){const cards=[[],[]];for(const [i,p] of s.players.entries())for(const [k,r] of p.played.entries())if(!isVerdArtifact(r)&&!zombie(r)&&!p.universalHalf?.includes(k))cards[physicalOwner(s,i,k)].push(r);return cards}
export function universalDiscardPool(s,i){return [...s.players[i].discard,...ownerDiscards(s)[i]]}
export function universalShop(s,i){if(!s.cfg.universal)return [];const p=s.players[i];if(p.faction===CRYSTALLINE&&!s.cfg.crystalCP)return [];return universalCatalog(p,universalDiscardPool(s,i)).filter(a=>equipped(s,i,a.id)).map(a=>({...a,reason:a.available?'':'Insufficient CP or eligible discard cards.'}))}
export function universalChoices(s,i){const p=s.players[i],q=s.players[1-i];if(!s.cfg.universal||p.universalUsed)return null;
 const own=p.played.map((rank,slot)=>({rank,slot})).filter(x=>supported(x.rank)&&physicalOwner(s,i,x.slot)===i);
 const enemy=q.played.map((rank,slot)=>({rank,slot})).filter(x=>supported(x.rank)&&physicalOwner(s,1-i,x.slot)===1-i);
 if(p.ability==='boomerang'&&enemy.length&&q.hand.some(r=>canDeployRank(q,r)))return {side:i,kind:p.ability,enemySlots:enemy};
 if(p.ability==='annex'&&own.length&&enemy.length)return {side:i,kind:p.ability,slots:own,enemySlots:enemy};
 return null;
}
function retriggerUniversal(s,i,r,slot){const p=s.players[i],rank=printed(r),rng=roundRandom.get(s)||Math.random;
 if(rank===QUEEN&&!trackedCounter(s,i,'queen',rank)){draw(p,1,rng);p.universalMinimum=Math.max(p.universalMinimum??0,p.played.length+1)}
 if(rank===DRONE&&p.played.map(printed).filter(x=>x===DRONE).length===3&&!p.universalDrone&&!trackedCounter(s,i,'drone',rank)){p.universalDrone=true;p.universalMinimum=Math.max(p.universalMinimum??0,p.played.length+1)}
}
export function chooseUniversal(s,i,slot,other){const opt=universalChoices(s,i);if(s.phase!=='play'||s.universalPending?.side!==i||!opt||!opt.enemySlots.some(x=>x.slot===other))return false;
 const p=s.players[i],q=s.players[1-i],r=q.played[other];
 if(opt.kind==='boomerang'){
  q.universalMinimum=Math.max(q.universalMinimum??0,q.played.length);
  const points=deployedValue(q,r,other),before=q.discard.length;discardBattlefieldSlot(s,1-i,other);
  if(!zombie(r)){if(q.discard.length!==before+1)throw Error('Boomerang owner mismatch');q.discard.pop();const token=tag(s,r,q.faction);q.hand.push(token);(q.universalBlocked??=[]).push(token)}
  (s.universalEvents??=[]).push({kind:opt.kind,side:i,target:1-i,rank:r,slot:other});
  p.universalUsed=true;delete s.universalPending;trace(s,'tactic',i,{ability:opt.kind,rank:r});
  if(!offerReaction(s,1-i,i,r,points,'boomerang','deploy'))advanceAlienTurn(s,1-i);return true;
 }else{
  if(!opt.slots.some(x=>x.slot===slot))return false;const own=p.played[slot];p.played[slot]=tag(s,r,q.faction);q.played[other]=tag(s,own,p.faction);
  if(p.fieldValues)delete p.fieldValues[slot];if(q.fieldValues)delete q.fieldValues[other];
  retriggerUniversal(s,i,r,slot);retriggerUniversal(s,1-i,own,other);
  (s.universalEvents??=[]).push({kind:opt.kind,side:i,target:1-i,rank:own,other:r});
 }
 p.universalUsed=true;delete s.universalPending;trace(s,'tactic',i,{ability:opt.kind,rank:r});advanceAlienTurn(s,1-i);return true;
}
export function botUniversal(s){const q=s.universalPending;if(!q)return false;const own=q.slots?.slice().sort((a,b)=>value(a.rank)-value(b.rank))[0],enemy=q.enemySlots.slice().sort((a,b)=>value(b.rank)-value(a.rank))[0];return chooseUniversal(s,q.side,own?.slot??null,enemy.slot)}

const printedValue=r=>verdTokenValue(r)??specialValue(r)??alienValues[r]??predatorValue(r)??(r===14?11:Math.min(r,10));
export const value=r=>tagged(r)?modifiedValue(r,printedValue):printedValue(r);
export const label=r=>tagged(r)?label(printed(r)):isVerdArtifact(r)?String(verdTokenValue(r)):specialValue(r)?.toString()??alienLabels[r]??predatorValue(r)?.toString()??({11:"J",12:"Q",13:"K",14:"A"}[r]||String(r));
export function shuffle(a,rng=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const order=r=>tagged(r)?order(printed(r)):verdTokenRank(r)??specialValue(r)??alienValues[r]??predatorValue(r)??r;
export function bonus(f,a,b,cfg={}){a=a.map(printed);b=b.map(printed);if(f===ALIEN||f===PREDATOR||f===MIMICS||f===CRYSTALLINE)return 0;if(f==="Diamonds")return order(a[0])<order(b[0])?3:0;if(f==="Afton Down"&&cfg.aftonStraight)return aftonStraightPoints(a,cfg.aftonExpanded===true);if(f==="Afton Down")return Math.min(3,2*[...new Set(a.map(order))].filter(x=>b.map(order).includes(x)).length);return a.slice(1).reduce((n,r,i)=>n+Number(f==="Verd"?verdOrder(a[i])<verdOrder(r):verdOrder(a[i])>verdOrder(r)),0)}
export function draw(p,n,rng){while(n-- >0){if(!p.deck.length){p.deck=shuffle(p.discard.map(resetGrowth),rng);p.discard=[]}if(!p.deck.length)break;p.hand.push(p.deck.pop())}}

export function start(f=["Diamonds","Verd"],cfg={},rng=Math.random){cfg={...defaults,...cfg};cfg.fogOfWar=fogOfWarFor(f,cfg);if(!alienTiers.includes(cfg.alienTier))cfg.alienTier="scout";let players=f.map((faction,i)=>({faction,alienTier:i===0&&alienTiers.includes(cfg.playerAlienTier)?cfg.playerAlienTier:cfg.alienTier,biomass:0,...(faction===PREDATOR?{lossStreak:0}:{}),life:cfg.life,cp:0,hand:[],deck:shuffle(faction===ALIEN?alienDeck:faction===PREDATOR?PREDATOR_DECK:faction===MIMICS?MIMIC_DECK:faction===CRYSTALLINE?CRYSTAL_DECK:Array.from({length:13},(_,i)=>i+2),rng),discard:[],played:[],ability:null,target:null,remaining:0,revealed:[],pending:null}));players.forEach(p=>draw(p,cfg.hand,rng));let leader=Math.floor(rng()*2);const state={cfg,players,round:1,leader,turn:leader,phase:"play",log:[],result:null,winner:null};if(asymmetricMatch(state)){roundRandom.set(state,rng);advanceAlienTurn(state,leader)}return state}
export function breakdown(p,opp,cfg={}){let a=p.played,b=opp.played,id=p.ability,base=a.reduce((t,r,k)=>t+deployedValue(p,r,k),0),alien=isAlien(p)?alienBonuses(a,p.alienTier,p.biomass):null,predator=isPredator(p)?predatorScore(p):null,faction=alien?.total??predator?.total??bonus(p.faction,a,b,cfg),upgrade=cfg.combatReactions===true&&p.ghostRemaining>0?2:0;if(id==="overgrowth")upgrade+=faction;if(id==="harmony"&&cfg.aftonStraight)upgrade+=aftonHarmonyPoints(a);else if(id==="harmony")upgrade+=Math.min(6,2*[...new Set(a.map(order))].filter(r=>b.map(order).includes(r)).length)-faction;if(id==="elite")upgrade+=5;if(id==="predatory")upgrade+=6;if(id==="apex")upgrade+=9;if(id==="singularity"&&!p.singularityCancelled&&a.length)upgrade+=Math.max(...a.map((r,k)=>deployedValue(p,r,k)));if(a.includes(p.target))upgrade+=id==="mutation"?2:id==="overclock"?4:0;const signature=cfg.signatureCombos?earnedSignature(p.faction,p.signatureRanks??a):null,allIn=allInPoints(p),smallStraight=!cfg.aftonStraight&&usesCP(p)&&!p.allInCards?smallStraightPoints(a,cfg):0;return {base,faction,upgrade,...(signature?{signature}:{}),...(smallStraight?{smallStraight}:{}),...(allIn?{allIn}:{}),total:base+faction+upgrade+smallStraight+allIn,cardValues:a.map((r,k)=>deployedValue(p,r,k)),...(alien?{alien}: {}),...(predator?{predator}: {})}}
export const rawDamage=margin=>Math.max(0,margin);
// Extra deployments are earned independently. Both triggers can occur only once.
function limit(queen,drones){return 3+Number(queen)+Number(drones>=3)}
function alienDeployed(p){const x=p.infiltrationLost;return (x?p.played.map((r,i)=>i===x.slot?x.rank:r):p.played).map(printed)}
export function deploymentLimit(p){return Math.min(p.reverseCap??Infinity,normalDeploymentLimit(p))}
function normalDeploymentLimit(p){
 if(isPredator(p))return Math.max(2,p.universalMinimum??0);
 if(!isAlien(p))return Math.max(p.universalMinimum??0,p.ability===FULL_OFFENSIVE.id?(p.offensiveLength??5):3);
 const played=alienDeployed(p);
 return Math.max(p.universalMinimum??0,limit(played.includes(QUEEN)&&!p.cancelledQueen,p.cancelledDrone?0:played.filter(r=>r===DRONE).length));
}
function hiveInterference(s){
 const {demons,awardCap}=HIVE_INTERFERENCE;
 const normal=s.cfg.income;
 if(!s.cfg.hiveInterference||normal<=awardCap)return null;
 const side=s.players.findIndex((p,i)=>isAlien(p)&&earnsCP(s.players[1-i],s.cfg)&&!isAlien(s.players[1-i])&&alienDeployed(p).filter(r=>r===DEMON).length>=demons);
 return side<0?null:{side,affected:1-side,normal,awarded:awardCap};
}
function canDeploy(p,s=null,i=null){return p.played.length<deploymentLimit(p)&&(p.hand.some(r=>canDeployRank(p,r))||!!(s&&verdDiscardChoices(s,i).length))}
function advanceAlienTurn(s,preferred){
 if(canDeploy(s.players[preferred],s,preferred))s.turn=preferred;
 else if(canDeploy(s.players[1-preferred],s,1-preferred))s.turn=1-preferred;
 else resolve(s);
}
function playClassic(s,i,r,deployed=r,handIndex){if(s.phase!=="play"||s.turn!==i)return false;let p=s.players[i],k=handIndex??p.hand.indexOf(r);if(k<0||p.hand[k]!==r||p.played.length===3)return false;p.hand.splice(k,1);p.played.push(deployed);trace(s,"deploy",i,{rank:deployed,slot:p.played.length-1});checkCardBoost(s,i,r);if(p.allInCards)p.allInCards.push(r);recordSignaturePlay(p,printed(r),s.cfg);if(s.cfg.infiltration)s.lastDeployment={side:i};s.players[1-i].revealed=s.players[1-i].revealed.filter(x=>x!==r);if(s.players.every(p=>p.played.length===3))resolve(s);else s.turn=1-i;return true}
function checkCardBoost(s,i,rank){
 const p=s.players[i];
 if(rank===p.target&&["mutation","overclock"].includes(p.ability)){
  if(trackedCounter(s,i,p.ability,rank))p.target=null;
  else recordCpEffect(s,i,p.ability,'active',p.ability==='overclock'?'+4 SCORE':'+2 SCORE');
 }
}
function trackedCounter(s,i,effect,rank){
 if(!counterCard(s,i,effect,rank))return false;
 trace(s,'cancel-ability',1-i,{ability:effect});
 return true;
}
const shortEngagement=s=>s.players.some(p=>p.hand.length+p.played.length<3);
function applyDeployment(s,i,r,rng,deployed=r){
 const p=s.players[i],opponent=s.players[1-i];
 p.played.push(deployed);
 trace(s,"deploy",i,{rank:deployed,slot:p.played.length-1});
 checkCardBoost(s,i,r);
 if(p.allInCards)p.allInCards.push(r);recordSignaturePlay(p,printed(r),s.cfg);
 if(s.cfg.infiltration)s.lastDeployment={side:i};
 if(!p.hand.includes(r))opponent.revealed=opponent.revealed.filter(x=>x!==r);
 else {
  const shown=opponent.revealed.indexOf(r);
  if(shown>=0)opponent.revealed.splice(shown,1);
 }
 applyMimic(s,i,printed(r),value,(side,effect,rank)=>trackedCounter(s,side,effect,rank));
 const queen=isAlien(p)&&printed(r)===QUEEN;
 const thirdDrone=isAlien(p)&&printed(r)===DRONE&&alienDeployed(p).filter(rank=>rank===DRONE).length===3;
 if(queen&&trackedCounter(s,i,'queen',r))p.cancelledQueen=true;
 if(thirdDrone&&trackedCounter(s,i,'drone',r))p.cancelledDrone=true;
 if(isAlien(p)){
  // Record the trigger when the original unit is actually deployed. A swap
  // changes the scoring slots, not which side activated the effect.
  if(queen&&!p.cancelledQueen||thirdDrone&&!p.cancelledDrone) (p.extraPlayTriggers??=[]).push(queen?'queen':'drone');
 }
 if(queen&&!p.cancelledQueen){draw(p,1,rng);trace(s,'extra-play',i,{ability:'queen'});}
 if(thirdDrone&&!p.cancelledDrone)trace(s,'extra-play',i,{ability:'drone'});

 return queen&&!p.cancelledQueen;
}
function deployCore(s,i,r,rng,deployed,handIndex){
 if(handIndex!==undefined&&(!Number.isInteger(handIndex)||s.players[i]?.hand[handIndex]!==r))return false;
 if(s.reactionPending||s.universalPending||s.symbiosisPending||s.sabotagePending||s.undyingRootsPending||!s.players[i]||!canDeployRank(s.players[i],r))return false;
 if(!s.cfg.universal&&!asymmetricMatch(s)&&!shortEngagement(s)&&!s.players.some(p=>p.ability===FULL_OFFENSIVE.id||VERD_DISCARD_IDS.includes(p.ability)))return playClassic(s,i,r,deployed,handIndex);
 if(s.phase!=='play'||s.turn!==i)return false;
 const p=s.players[i],k=handIndex??p.hand.indexOf(r);
 if(k<0||p.hand[k]!==r||!canDeploy(p))return false;
 p.hand.splice(k,1);
 const queen=applyDeployment(s,i,r,rng,deployed);
 advanceAlienTurn(s,queen?i:1-i);
 return true;
}
// An ordinary deployment may be recalled until another committed combat action.
 // Snapshots remain server-side; only hand and field indices are projected to the owner.
// JSONB may reorder object keys when a match is fetched again.
const recallFingerprint=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const recallState=s=>{const {recallDeployment,clock,trace,...state}=s;return recallFingerprint(state)};
export function play(s,i,r,rng=roundRandom.get(s)||Math.random,deployed=r,handIndex){
 if(!s.cfg.recallDeployment)return deployCore(s,i,r,rng,deployed,handIndex);
 const p=s.players[i],index=handIndex??p?.hand.indexOf(r)??-1,slot=p?.played.length??-1;
 const before=structuredClone(s),events=before.trace?.events.length;
 const ok=deployCore(s,i,r,rng,deployed,handIndex);
 if(!ok)return false;
 delete s.recallDeployment;
 if(index<0||deployed!==r||s.phase!=='play'||s.round!==before.round||s.turn===i||s.reactionPending||s.universalPending||s.symbiosisPending||s.sabotagePending||s.undyingRootsPending)return true;
 const expected=structuredClone(before),q=expected.players[i];
 q.hand.splice(index,1);q.played.push(r);
 if(q.allInCards)q.allInCards.push(r);
 recordSignaturePlay(q,printed(r),expected.cfg);
 if(expected.cfg.infiltration)expected.lastDeployment={side:i};
 const opponent=expected.players[1-i];
 const classic=!before.cfg.universal&&!asymmetricMatch(before)&&!shortEngagement(before)&&!before.players.some(p=>p.ability===FULL_OFFENSIVE.id||VERD_DISCARD_IDS.includes(p.ability));
 // The second-value cache is a reversible bookkeeping update unless a Mimic
 // actually copies it (that changes an effect/event and fails the guard).
 if(!classic&&q.played.length===2&&q.secondDeploymentValue==null&&!(opponent.pendingCopies?.length)){
  q.secondDeploymentValue=fieldValue(q,q.played.length-1,value);opponent.pendingCopies=[];
 }
 if(!q.hand.includes(r)||classic)opponent.revealed=opponent.revealed.filter(x=>x!==r);
 else{const k=opponent.revealed.indexOf(r);if(k>=0)opponent.revealed.splice(k,1)}
 expected.turn=s.turn;
 const traceOK=events===undefined||s.trace?.events.length===events&&events>=160||s.trace?.events.length===events+1&&s.trace.events.at(-1)?.kind==='deploy';
 if(!traceOK||recallState(expected)!==recallState(s))return true;
 s.recallDeployment={side:i,index,slot,rank:r,round:s.round,previousPlayers:before.players,previousLast:before.lastDeployment,traceLength:events,after:recallState(s),afterTrace:s.trace?.events.length};
 return true;
}
export function recallDeploymentView(s,i){
 const m=s.recallDeployment;
 if(!m||m.side!==i||s.phase!=='play'||s.round!==m.round||s.turn===i||recallState(s)!==m.after||s.trace?.events.length!==m.afterTrace)return null;
 return {index:m.index,slot:m.slot,rank:m.rank};
}
export function recallDeployedCard(s,i){
 if(!recallDeploymentView(s,i))return false;
 const m=s.recallDeployment;
 s.players=m.previousPlayers;
 if(m.previousLast===undefined)delete s.lastDeployment;else s.lastDeployment=m.previousLast;
 if(m.traceLength!==undefined)s.trace.events.length=m.traceLength;
 s.turn=i;delete s.recallDeployment;
 return true;
}
export function canArmSabotage(s,side,ownRank){
 const p=s.players[side],op=s.players[1-side];
 return !!(equipped(s,side,'systems-sabotage')&&s.cfg.systemsSabotage?.[side]===true&&p?.faction==='Boffin'&&p.ability==='advanced'&&ownRank===2&&p.hand.includes(2)&&p.cp>=cpPrice(s.cfg,SYSTEMS_SABOTAGE.id,SYSTEMS_SABOTAGE.cost)&&!p.sabotageArmed&&!isPredator(op)&&canResolveRecon(s,side));
}
export function sabotageSlots(s,target){
 if(isPredator(s.players[target]))return [];
 return s.players[target].played.map((_,i)=>i).filter(i=>canOpponentDiscardDeployed(s,target,i));
}
function discardBattlefieldSlot(s,target,slot){
 const p=s.players[target],swap=s.infiltrationSwap,rank=p.played[slot];
 const swapKey=swap&&(swap.side===target?'ownSlot':'enemySlot');
 const originalOwner=swap&&swap[swapKey]===slot?1-target:target;
 p.played.splice(slot,1);if(!discardVerdArtifact(s,rank)){const owner=s.players[originalOwner];if(zombie(rank))(owner.removed??=[]).push(rank);else owner.discard.push(resetGrowth(rank))}if(p.fieldValues)p.fieldValues.splice(slot,1);if(p.pendingCopies)p.pendingCopies=p.pendingCopies.filter(k=>k!==slot).map(k=>k>slot?k-1:k);
 if(p.signatureRanks)p.signatureRanks.splice(slot,1);
 if(p.allInCards)p.allInCards.splice(slot,1);
 if(swap&&swap[swapKey]>=0)swap[swapKey]=swap[swapKey]===slot?-1:swap[swapKey]>slot?swap[swapKey]-1:swap[swapKey];
 if(p.infiltrationLost){if(p.infiltrationLost.slot===slot)delete p.infiltrationLost;else if(p.infiltrationLost.slot>slot)p.infiltrationLost.slot--;}
 return rank;
}
export function symbiosisSacrificeOptions(s){return s?.symbiosisPending??null}
export function chooseSymbiosisSacrifice(s,i,slot){
 const q=s.symbiosisPending;if(s.phase!=='play'||q?.side!==i||!Number.isInteger(slot)||!q.slots.includes(slot))return false;
 const p=s.players[i],points=deployedValue(p,p.played[slot],slot),rank=discardBattlefieldSlot(s,i,slot);
 (s.symbiosisLog??=[]).push({side:i,slot,rank,points});trace(s,'symbiosis-sacrifice',i,{ability:SYMBIOSIS.id,rank,slot});
 delete s.symbiosisPending;resolve(s);return true;
}
export function botSymbiosisSacrifice(s){
 const q=symbiosisSacrificeOptions(s);if(!q)return false;
 const p=s.players[q.side],o=s.players[1-q.side];const score=slot=>{const trial={...p,played:p.played.filter((_,k)=>k!==slot),fieldValues:p.fieldValues?.filter((_,k)=>k!==slot),signatureRanks:p.signatureRanks?.filter((_,k)=>k!==slot)};return breakdown(trial,o,s.cfg).total-breakdown(o,trial,s.cfg).total};
 return chooseSymbiosisSacrifice(s,q.side,[...q.slots].sort((a,b)=>score(b)-score(a)||a-b)[0]);
}
export function chooseSabotageDiscard(s,target,slot){
 const pending=s.sabotagePending;
 if(s.phase!=='play'||pending?.target!==target||!Number.isInteger(slot)||!sabotageSlots(s,target).includes(slot))return false;
 const p=s.players[target],points=deployedValue(p,p.played[slot],slot),rank=discardBattlefieldSlot(s,target,slot);
 (s.sabotageLog??=[]).push({actor:pending.actor,target,slot,rank,cost:cpPrice(s.cfg,SYSTEMS_SABOTAGE.id,SYSTEMS_SABOTAGE.cost)});
 trace(s,'sabotage-discard',target,{rank,slot,ability:SYSTEMS_SABOTAGE.id,cost:cpPrice(s.cfg,SYSTEMS_SABOTAGE.id,SYSTEMS_SABOTAGE.cost)});
 delete s.sabotagePending;if(!offerReaction(s,target,pending.actor,rank,points,'systems-sabotage','resolve'))resolve(s);return true;
}
export function botSabotageSlot(s,target){
 const p=s.players[target],op=s.players[1-target];
 const score=slot=>{const copy={...p,played:p.played.filter((_,i)=>i!==slot),fieldValues:p.fieldValues?.filter((_,i)=>i!==slot)};if(p.signatureRanks)copy.signatureRanks=p.signatureRanks.filter((_,i)=>i!==slot);if(p.allInCards)copy.allInCards=p.allInCards.filter((_,i)=>i!==slot);return breakdown(copy,op,s.cfg).total-breakdown(op,copy,s.cfg).total;};
 return sabotageSlots(s,target).sort((a,b)=>score(b)-score(a)||a-b)[0];
}
function reactionLegal(s,i,id){
 const p=s.players[i],a=REACTIONS.find(x=>x.id===id);
 return !!(s.cfg.combatReactions===true&&a&&earnsCP(p,s.cfg)&&equipped(s,i,id)&&abilityAllowed(s,i,id)&&p.cp>=a.cost&&(id==='ghost'?!(p.ghostRemaining>0):!p.reverseUsed));
}
function offerReaction(s,side,actor,rank,points,source,resume){
 if(!s.cfg.combatReactions||!Number.isFinite(points)||points<=0||side===actor)return false;
 if(!REACTIONS.some(a=>reactionLegal(s,side,a.id)))return false;
 s.reactionPending={side,actor,rank,points,source,resume};s.turn=side;return true;
}
export function reactionOptions(s){
 const q=s.reactionPending;if(!q||s.phase!=='play')return null;
 const foe=s.players[q.actor];
 const slots=foe.played.map((rank,slot)=>({rank,slot,points:deployedValue(foe,rank,slot)})).filter(x=>x.points>0&&canOpponentDiscardDeployed(s,q.actor,x.slot));
 return {...q,ghost:reactionLegal(s,q.side,'ghost'),reverse:reactionLegal(s,q.side,'reverse'),hpDamage:Math.ceil(q.points/2),slots};
}
export function chooseReaction(s,side,kind,slot=null){
 const q=reactionOptions(s);if(!q||q.side!==side)return false;
 const p=s.players[side],foe=s.players[q.actor],event={side,actor:q.actor,source:q.source,rank:q.rank,points:q.points,kind};
 if(kind==='ghost'){
  if(!q.ghost)return false;p.cp-=2;p.ghostRemaining=3;
 }else if(kind==='reverse-hp'){
  if(!q.reverse)return false;p.cp-=4;p.reverseUsed=true;event.amount=q.hpDamage;
 }else if(kind==='reverse-card'){
  const target=q.slots.find(x=>x.slot===slot);if(!q.reverse||!target)return false;
  const cap=deploymentLimit(foe),after=Math.max(0,target.points-q.points);p.cp-=4;p.reverseUsed=true;
  Object.assign(event,{targetRank:target.rank,slot,before:target.points,after});
  if(!after){discardBattlefieldSlot(s,q.actor,slot);foe.reverseCap=Math.max(0,cap-1);}
  else (foe.fieldValues??=[])[slot]=after;
 }else if(kind!=='pass')return false;
 if(kind!=='pass'){(s.reactionEvents??=[]).push(event);trace(s,'tactic',side,{ability:kind,cost:kind==='ghost'?2:4,rank:q.rank,slot});}
 delete s.reactionPending;
 if(q.resume==='deploy')advanceAlienTurn(s,side);else resolve(s);
 return true;
}
export function botReaction(s){
 const q=reactionOptions(s);if(!q)return false;
 if(q.reverse&&q.hpDamage>=s.players[q.actor].life)return chooseReaction(s,q.side,'reverse-hp');
 const target=q.slots.slice().sort((a,b)=>Math.min(b.points,q.points)-Math.min(a.points,q.points)||a.points-b.points)[0];
 if(q.reverse&&q.points>=6){if(target&&Math.min(target.points,q.points)>q.hpDamage)return chooseReaction(s,q.side,'reverse-card',target.slot);return chooseReaction(s,q.side,'reverse-hp');}
 if(q.ghost&&s.round<s.cfg.rounds)return chooseReaction(s,q.side,'ghost');
 return chooseReaction(s,q.side,'pass');
}
function resolve(s){
 if(s.reactionPending||s.universalPending||s.symbiosisPending||s.sabotagePending||s.undyingRootsPending)return;
 if(s.cfg.universal){for(const i of [s.leader,1-s.leader]){const p=s.players[i];if(!['boomerang','annex'].includes(p.ability)||p.universalUsed)continue;const q=universalChoices(s,i);if(q){s.universalPending=q;s.turn=i;return}p.universalUsed=true;(s.universalEvents??=[]).push({kind:p.ability,side:i,miss:true})}}
 // Pay the fusion cost before enemy sabotage; the two ordinary deployments alone determine the trigger.
 for(const [i,p] of s.players.entries()){
  if(p.ability!==SYMBIOSIS.id||!p.verdDiscardUsed||p.symbiosisChecked)continue;
  p.symbiosisChecked=true;
  const slots=p.played.map((_,k)=>k).filter(k=>k!==p.symbiosisSlot&&!isVerdHybrid(p.played[k]));
  if(slots.some(k=>Number.isInteger(p.played[k])&&p.played[k]>=11&&p.played[k]<=14)){s.symbiosisPending={side:i,slots};s.turn=i;return}
 }
 // Both deployments are complete. Never reopen combat after a removal.
 for(const actor of [s.leader,1-s.leader]){
  const p=s.players[actor];if(!p.sabotageArmed)continue;
  p.sabotageArmed=false;
  const target=1-actor;
  if(!sabotageSlots(s,target).length){p.cp+=cpPrice(s.cfg,SYSTEMS_SABOTAGE.id,SYSTEMS_SABOTAGE.cost);(s.sabotageLog??=[]).push({actor,target,refunded:true,cost:cpPrice(s.cfg,SYSTEMS_SABOTAGE.id,SYSTEMS_SABOTAGE.cost)});continue;}
  s.sabotagePending={actor,target};s.turn=target;return;
 }

 for(const [i,p] of s.players.entries()){
  if(p.ability!==UNDYING_ROOTS.id||p.undyingRootsChecked)continue;
  p.undyingRootsChecked=true;
  const options=rootsOptions(s,i);
  if(options){s.undyingRootsPending=options;s.turn=i;return}
  p.cp+=UNDYING_ROOTS.cost;p.ability=null;(s.undyingRootsLog??=[]).push({side:i,refunded:true});trace(s,'ability-refund',i,{ability:UNDYING_ROOTS.id,cost:10});
 }
 for(const [i,p] of s.players.entries()){
  if(p.ability!=='singularity'||!p.played.length)continue;
  const strongest=p.played.reduce((a,b)=>order(b)>order(a)?b:a);
  if(trackedCounter(s,i,'singularity',strongest))p.singularityCancelled=true;
 }
 if(s.cfg.universal){for(const [i,p] of s.players.entries())if(p.ability==='shield-breaker'){const q=s.players[1-i],slot=highestSlot(q.played,(r,k)=>deployedValue(q,r,k));if(slot>=0){const before=deployedValue(q,q.played[slot],slot);(q.universalHalf??=[]).push(slot);(s.universalEvents??=[]).push({kind:'shield-breaker',side:i,target:1-i,rank:q.played[slot],slot,before,after:deployedValue(q,q.played[slot],slot)})}else (s.universalEvents??=[]).push({kind:'shield-breaker',side:i,target:1-i,miss:true})}for(const [i,p] of s.players.entries())for(const [k,r] of p.played.entries())if(zombie(r)||p.universalHalf?.includes(k))(s.players[physicalOwner(s,i,k)].removed??=[]).push(r)}
 const warp=!!(s.cfg.universal&&warpActive(s.players));
 let [a,b]=s.players;let details=s.players.map((p,i)=>breakdown(p,s.players[1-i],s.cfg)),scores=details.map(x=>x.total),shields=s.players.map((p,i)=>({shield:3,iron:10,ascend:4}[p.ability]||0)+(details[i].signature?.shield??0)),damage=scores.map((v,i)=>Math.max(0,rawDamage(warp?v-scores[1-i]:scores[1-i]-v)-shields[i]));s.players.forEach((p,i)=>p.life=Math.max(0,p.life-damage[i]));finishVerdArtifacts(s);const massEvents=finishMassExtinction(s);for(const event of massEvents)damage[1-event.side]+=event.damage;for(const event of s.reactionEvents??[]){if(event.kind!=='reverse-hp')continue;const target=s.players[event.actor];event.damage=Math.min(target.life,event.amount);target.life-=event.damage;damage[event.actor]+=event.damage}s.players.forEach((p,i)=>refundUnavailableVerdDiscard(s,i));const allIn=settleAllIn(s.players),wealthEvents=finishShareTheWealth(s);s.result={round:s.round,...(s.cfg.combatReactions?{reactionEvents:(s.reactionEvents??[]).map(e=>({...e})),ghostBonus:details.map((_,i)=>s.players[i].ghostRemaining>0?2:0)}:{}),...(s.cfg.universal?{warp,universalEvents:[...(s.universalEvents??[])]}:{}),scores,details,damage,...(wealthEvents.length?{shareTheWealth:wealthEvents}:{}),...(s.undyingRootsLog?.length?{undyingRoots:s.undyingRootsLog.map(x=>({...x}))}:{}),...(s.verdDiscardLog?.length?{verdDiscard:s.verdDiscardLog.map(x=>({...x}))}:{}),...(massEvents.length?{massExtinction:massEvents}:{}),...(s.symbiosisLog?.length?{symbiosisSacrifice:s.symbiosisLog.map(x=>({...x}))}:{}),rawDamage:scores.map((v,i)=>rawDamage(warp?v-scores[1-i]:scores[1-i]-v)),blocked:scores.map((v,i)=>Math.min(shields[i],rawDamage(warp?v-scores[1-i]:scores[1-i]-v))),cards:s.players.map(p=>[...p.played]),...(s.mimicEvents?.length?{mimicEvents:s.mimicEvents.map(x=>({...x}))}:{}),life:s.players.map(p=>p.life),abilities:s.players.map(p=>p.ability),...(s.aftonEvents?.length?{aftonEvents:[...s.aftonEvents]}:{}),targets:s.players.map(p=>p.target),...(s.players.some(isAlien)?{extraPlayTriggers:s.players.map(p=>[...(p.extraPlayTriggers??[])])}:{}),...(allIn?{allIn}:{}),...(s.infiltrationSwap?{infiltration:{...s.infiltrationSwap}}:{}),...(s.reconLog?.length?{recon:s.reconLog.map(x=>({...x}))}:{}),...(s.sabotageLog?.length?{sabotage:s.sabotageLog.map(x=>({...x}))}:{})};s.log.push(s.result);for(const p of s.players)if(p.ghostRemaining>0)p.ghostRemaining--;trace(s,"resolve");s.players.forEach((p,i)=>{if(isPredator(p))p.lossStreak=nextPredatorStreak(p.lossStreak,scores[i],scores[1-i])});if(a.life===0||b.life===0||s.round===s.cfg.rounds){s.phase="end";s.winner=a.life===b.life?-1:a.life>b.life?0:1;trace(s,"match-end");return}const interference=hiveInterference(s);if(interference)s.result.hiveInterference=interference;s.players.forEach((p,i)=>{if(earnsCP(p,s.cfg))p.cp+=interference?.affected===i?interference.awarded:s.cfg.income;if(isAlien(p)&&["invasion","extinction"].includes(p.alienTier))p.biomass=Math.min(4,p.biomass+1);p.pending=null;p.ability=null;p.target=null;p.remaining=0;p.revealed=[]});s.phase=s.cfg.phasedRounds?"resolve":"shop";trace(s,"round-income")}
// Referral access is set explicitly at match creation, not through the XP store.
export function shareTheWealthShop(s,i){
 const p=s?.players?.[i],t=s?.players?.[1-i];
 if(!p||!t||s.phase!=='shop'||s.cfg.shareTheWealthAccess?.[i]!==true||!factions.includes(p.faction)||!factions.includes(t.faction))return null;
 const reason=p.shareTheWealthUsed?'Already used this match.':p.pending?'One purchase per engagement.':p.cp<SHARE_THE_WEALTH.cost?'Need 15 CP.':'';
 return {...SHARE_THE_WEALTH,desc:'Opponent draws up to 5 extra cards. After combat, permanently remove the same number from their remaining hand. Once per match.'+(reason?' '+reason:''),reason};
}
function activateShareTheWealth(s,i){
 const p=s.players[i],t=s.players[1-i];if(p.ability!==SHARE_THE_WEALTH.id)return;
 try{
  const x=beginShareTheWealth({...p,id:i,cp:p.cp+SHARE_THE_WEALTH.cost},{...t,id:1-i},{entitled:s.cfg.shareTheWealthAccess?.[i]===true,round:s.round});
  p.cp=x.actor.cp;p.shareTheWealthUsed=true;t.deck=x.target.deck;t.hand=x.target.hand;t.shareTheWealth=x.target.shareTheWealth;
  trace(s,'tactic',i,{ability:SHARE_THE_WEALTH.id,cost:15,drawn:t.shareTheWealth.drawn.length});
 }catch(e){p.cp+=SHARE_THE_WEALTH.cost;p.ability=null;p.shareTheWealthRefunded=true;trace(s,'ability-refund',i,{ability:SHARE_THE_WEALTH.id,cost:15});}
}
function finishShareTheWealth(s){
 const events=[];
 for(const [i,p] of s.players.entries()){
  if(!p.shareTheWealth||p.shareTheWealth.round!==s.round)continue;
  const drawn=p.shareTheWealth.drawn.length,x=settleShareTheWealth(p,s.round);
  p.hand=x.target.hand;p.removed=x.target.removed;delete p.shareTheWealth;
  events.push({target:i,drawn,removed:x.removed.length});
  trace(s,'remove-card',i,{ability:SHARE_THE_WEALTH.id,count:x.removed.length});
 }
 return events;
}
export const PARASITIC_ROOTS=Object.freeze({id:'parasitic-roots',name:'Parasitic Roots',cost:4,desc:'Deploy one card from your opponent’s discard instead of a hand card. It returns to its owner after combat; only its base points are borrowed.'});
export const SYMBIOSIS=Object.freeze({id:'symbiosis',name:'Symbiosis',cost:5,desc:'Fuse two of your discarded cards into one deployment worth their combined point values. Both source cards are permanently consumed. If either of your other two deployed cards is a Jack, Queen, King or Ace, discard one of those two before scoring. Numbered cards 2–10 are safe.'});
export const MASS_EXTINCTION=Object.freeze({id:'mass-extinction',name:'Mass Extinction',cost:15,desc:'After ordinary combat, permanently consume your entire discard pile. Deal 1 unavoidable HP damage per card consumed, even if you lost the engagement.'});
export const VERD_DISCARD_ABILITIES=Object.freeze([PARASITIC_ROOTS,SYMBIOSIS,MASS_EXTINCTION]);
const VERD_DISCARD_IDS=[PARASITIC_ROOTS.id,SYMBIOSIS.id];
// Token identities are round-local; source cards are never duplicated into normal decks.
export const isVerdArtifact=r=>Number.isInteger(r)&&((r>=10000&&r<12000)||(r>=20000&&r<22000));
export const isVerdHybrid=r=>isVerdArtifact(r)&&r>=20000;
export const verdBorrowedRank=r=>isVerdArtifact(r)&&r<12000?(r-10000)%1000:null;
function verdTokenValue(r){if(!isVerdArtifact(r))return undefined;return isVerdHybrid(r)?(r-20000)%1000:value(verdBorrowedRank(r))}
function verdTokenRank(r){if(!isVerdArtifact(r))return undefined;const original=verdBorrowedRank(r);return original!==null&&original>=2&&original<=14?original:verdTokenValue(r)}
const verdOrder=r=>verdTokenRank(r)??printed(r);
export function verdDiscardShop(s,i){
 const p=s?.players?.[i];if(!p||p.faction!=='Verd'||s.phase!=='shop'||s.cfg.verdDiscardAccess?.[i]!==true)return [];
 return VERD_DISCARD_ABILITIES.map(a=>{const reason=p.pending?'One purchase per engagement.':p.cp<a.cost?'Need '+a.cost+' CP.':'';return {...a,reason}});
}
function verdDiscardChoices(s,i){
 const p=s?.players?.[i];if(!p||p.faction!=='Verd'||p.verdDiscardUsed||p.allInCards||p.played.length>=deploymentLimit(p)||!VERD_DISCARD_IDS.includes(p.ability))return [];
 const pool=p.ability===PARASITIC_ROOTS.id?s.players[1-i].discard:p.discard;
 const ranks=[...new Set(pool.filter(r=>!isVerdArtifact(r)))];
 return p.ability===SYMBIOSIS.id&&ranks.length<2?[]:ranks;
}
export function verdDiscardOptions(s,i){
 if(s.phase!=='play'||s.turn!==i||s.reactionPending||s.symbiosisPending||s.sabotagePending||s.undyingRootsPending)return [];
 return verdDiscardChoices(s,i);
}
export function deployVerdDiscard(s,i,r,other=null,rng=roundRandom.get(s)||Math.random){
 const ranks=verdDiscardOptions(s,i),p=s.players[i];if(!ranks.includes(r))return false;
 const fusion=p.ability===SYMBIOSIS.id;if(fusion&&(!ranks.includes(other)||r===other))return false;
 const owner=fusion?i:1-i,pool=s.players[owner].discard;
 if(!pool.includes(r)||fusion&&!pool.includes(other))return false;
 pool.splice(pool.indexOf(r),1);if(fusion){pool.splice(pool.indexOf(other),1);(p.removed??=[]).push(r,other)}
 const token=fusion?20000+i*1000+value(r)+value(other):10000+i*1000+r;
 (s.verdArtifacts??={})[token]={owner,rank:r,fusion,returned:false};
 p.verdDiscardUsed=true;if(fusion)p.symbiosisSlot=p.played.length;
 (s.verdDiscardLog??=[]).push({side:i,ability:p.ability,rank:r,...(fusion?{other}:{}),points:value(token)});
 trace(s,'tactic',i,{ability:p.ability,rank:r,otherRank:other});
 applyDeployment(s,i,token,rng);advanceAlienTurn(s,1-i);return true;
}
function discardVerdArtifact(s,r){
 const x=s.verdArtifacts?.[r];if(!isVerdArtifact(r))return false;
 if(x&&!x.fusion&&!x.returned){s.players[x.owner].discard.push(resetGrowth(x.rank));x.returned=true}
 return true;
}
function finishVerdArtifacts(s){for(const key of Object.keys(s.verdArtifacts??{}))discardVerdArtifact(s,+key)}
function finishMassExtinction(s){
 const events=[];
 for(const [i,p] of s.players.entries())if(p.ability===MASS_EXTINCTION.id){
  const ranks=p.discard.splice(0).filter(r=>!isVerdArtifact(r));(p.removed??=[]).push(...ranks);
  const damage=ranks.length;events.push({side:i,damage});s.players[1-i].life=Math.max(0,s.players[1-i].life-damage);
  trace(s,'tactic',i,{ability:MASS_EXTINCTION.id,cost:15});
 }
 return events;
}
function refundUnavailableVerdDiscard(s,i){
 const p=s.players[i];if(!VERD_DISCARD_IDS.includes(p.ability)||p.verdDiscardUsed||p.played.length>=deploymentLimit(p)&&p.verdDiscardWasAvailable)return;
 if(!p.verdDiscardWasAvailable){p.cp+=VERD_DISCARD_ABILITIES.find(a=>a.id===p.ability).cost;(s.verdDiscardLog??=[]).push({side:i,ability:p.ability,refunded:true});p.ability=null}
}
export const UNDYING_ROOTS=Object.freeze({id:'undying-roots',name:'Undying Roots',cost:10,desc:'After deployments and enemy sabotage, sacrifice a discarded 2 permanently. Recover a different discarded card to replace one of your deployed cards or fill a slot lost to sabotage. Scores are calculated afterward.'});
export function undyingRootsShop(s,i){
 const p=s?.players?.[i];if(!p||p.faction!=='Verd'||s.phase!=='shop'||s.cfg.undyingRootsAccess?.[i]!==true)return null;
 const reason=p.pending?'One purchase per engagement.':p.cp<UNDYING_ROOTS.cost?'Need 10 CP.':!p.discard.includes(2)&&!p.played.includes(2)?'A 2 must be in your discard pile.':'';
 return {...UNDYING_ROOTS,reason,desc:UNDYING_ROOTS.desc+(reason?' '+reason:'')};
}
function rootsOptions(s,i){
 const p=s.players[i];if(!p.discard.includes(2))return null;
 const ranks=[...new Set(p.discard.filter(r=>r!==2&&Number.isInteger(r)&&r>=3&&r<=14))];
 const hit=(s.sabotageLog??[]).find(x=>x.target===i&&!x.refunded&&Number.isInteger(x.slot));
 const slots=hit&&p.played.length<3?[Math.min(hit.slot,p.played.length)]:p.played.map((_,k)=>k);
 return ranks.length&&slots.length?{side:i,ranks,slots,restore:!!hit&&p.played.length<3}:null;
}
export function undyingRootsOptions(s){return s?.undyingRootsPending??null}
export function chooseUndyingRoots(s,i,slot,rank){
 const q=s.undyingRootsPending,p=s.players[i];
 if(s.phase!=='play'||q?.side!==i)return false;
 // A null rank is a deliberate pass. The committed CP is not refunded.
 if(rank===null){delete s.undyingRootsPending;resolve(s);return true}
 if(!q.slots.includes(slot)||!q.ranks.includes(rank)||!p.discard.includes(2)||!p.discard.includes(rank))return false;
 p.discard.splice(p.discard.indexOf(2),1);p.discard.splice(p.discard.indexOf(rank),1);(p.removed??=[]).push(2);
 const swap=s.infiltrationSwap,key=swap&&(swap.side===i?'ownSlot':'enemySlot');
 let replaced=null;
 if(q.restore){
  p.played.splice(slot,0,rank);
  if(p.fieldValues)p.fieldValues.splice(slot,0,undefined);
  if(p.signatureRanks)p.signatureRanks.splice(slot,0,rank);
  if(p.pendingCopies)p.pendingCopies=p.pendingCopies.map(k=>k>=slot?k+1:k);
  if(swap&&swap[key]>=slot)swap[key]++;
 }else{
  replaced=p.played[slot];const owner=swap&&swap[key]===slot?1-i:i;
  if(!discardVerdArtifact(s,replaced))s.players[owner].discard.push(resetGrowth(replaced));p.played[slot]=rank;
  if(p.fieldValues)delete p.fieldValues[slot];
  if(p.signatureRanks)p.signatureRanks[slot]=rank;
  if(p.pendingCopies)p.pendingCopies=p.pendingCopies.filter(k=>k!==slot);
  if(swap&&swap[key]===slot)swap[key]=-1;
 }
 (s.undyingRootsLog??=[]).push({side:i,slot,rank,replaced,restored:q.restore});
 trace(s,'tactic',i,{ability:UNDYING_ROOTS.id,rank,slot,cost:10});
 delete s.undyingRootsPending;resolve(s);return true;
}
export function botUndyingRoots(s){
 const q=undyingRootsOptions(s);if(!q)return false;
 const p=s.players[q.side],o=s.players[1-q.side];let best=null;
 for(const slot of q.slots)for(const rank of q.ranks){
  const cards=[...p.played];if(q.restore)cards.splice(slot,0,rank);else cards[slot]=rank;
  const trial={...p,played:cards,fieldValues:undefined,signatureRanks:cards};
  const score=breakdown(trial,o,s.cfg).total-breakdown(o,trial,s.cfg).total;
  if(!best||score>best.score)best={slot,rank,score};
 }
 return chooseUndyingRoots(s,q.side,best.slot,best.rank);
}
export function buy(s,i,id,slots){if(!equipped(s,i,id))return false;let p=s.players[i];if(isUniversal(id)){const x=universalShop(s,i).find(a=>a.id===id);if(s.phase!=='shop'||p.pending||!x?.available)return false;if(['zombify','illegal-upgrade'].includes(id)){const pool=universalDiscardPool(s,i),eligible=discardChoices(p,id,pool).map(x=>x.slot),n=id==='zombify'?1:2;if(!Array.isArray(slots)||slots.length!==n||new Set(slots).size!==n||slots.some(k=>!eligible.includes(k)))return false;p.universalPick=[...slots]}p.cp-=x.cost;p.pending=id;p.concealedCommand={id,cost:x.cost,round:s.round+Number(!s.cfg.phasedRounds)};trace(s,'purchase',i,{ability:id,cost:x.cost});return true}let x=VERD_DISCARD_ABILITIES.some(a=>a.id===id)?verdDiscardShop(s,i).find(a=>a.id===id):id===UNDYING_ROOTS.id?undyingRootsShop(s,i):id===SHARE_THE_WEALTH.id?shareTheWealthShop(s,i):id===INFILTRATION.id?infiltrationShop(s,i):shopFor(p.faction,s.cfg).find(x=>x.id===id);if(s.phase!=="shop"||!abilityAllowed(s,i,id)||!x||x.reason||p.pending||p.cp<x.cost)return false;p.cp-=x.cost;p.pending=id;p.concealedCommand={id,cost:x.cost,round:s.round+Number(!s.cfg.phasedRounds)};trace(s,"purchase",i,{ability:id,cost:x.cost,round:s.round+Number(!s.cfg.phasedRounds)});return true}
export function nextRecon(s) {
  if(!s?.cfg.advancedReconDisruption||s.phase!=='prepare'||s.discardReaction)return null;
  return [s.leader,1-s.leader].find(i=>s.players[i].reconPending)??null;
}
export function canResolveRecon(s,side) {
  return nextRecon(s)===side&&s.players[side].hand.length>deploymentLimit(s.players[side])&&s.players[1-side].hand.length>deploymentLimit(s.players[1-side]);
}
export function refundRecon(s,side) {
  if(nextRecon(s)!==side||canResolveRecon(s,side))return false;
  const p=s.players[side];
  p.cp+=shopFor(p.faction,s.cfg).find(x=>x.id==='advanced').cost;
  p.ability=null;p.reconPending=false;p.reconRefunded=true;
  return true;
}
export function applyRecon(s,side,ownRank,opposingRank,sabotage=false) {
  if(sabotage&&!canArmSabotage(s,side,ownRank))return false;
  if(!canResolveRecon(s,side)||!discardWithRecovery(s,side,ownRank,opposingRank,[deploymentLimit(s.players[side]),deploymentLimit(s.players[1-side])]))return false;
  s.players[side].reconPending=false;
  // Discarded growth is reset when the round is cleaned up; newly drawn cards never grow early.
  if(sabotage){s.players[side].cp-=cpPrice(s.cfg,SYSTEMS_SABOTAGE.id,SYSTEMS_SABOTAGE.cost);s.players[side].sabotageArmed=true;s.players[side].concealedSabotage={id:"systems-sabotage",cost:cpPrice(s.cfg,SYSTEMS_SABOTAGE.id,SYSTEMS_SABOTAGE.cost),round:s.round};trace(s,'purchase',side,{ability:SYSTEMS_SABOTAGE.id,cost:cpPrice(s.cfg,SYSTEMS_SABOTAGE.id,SYSTEMS_SABOTAGE.cost)});}
  (s.reconLog??=[]).push({side,ownRank,opposingRank,recovered:false});
  return true;
}
export function canUseSecondChance(s,side) {
  return (s?.cfg.secondChance===true||s?.cfg.secondChance?.[side]===true)&&canRecoverDiscard(s,side);
}
export function resolveSecondChance(s,side,use) {
  if(use&&!canUseSecondChance(s,side))return false;
  if(!respondToDiscard(s,side,use))return false;
  if(use)s.reconLog.at(-1).recovered=true;
  return true;
}
export function botRecon(s,side) {
  const [a,b]=[s.players[side],s.players[1-side]];
  if(!canResolveRecon(s,side))return refundRecon(s,side);
  const own=[...a.hand].sort((x,y)=>value(x)-value(y))[0];
  const enemy=[...b.hand].sort((x,y)=>value(y)-value(x))[0];
  return applyRecon(s,side,own,enemy,canArmSabotage(s,side,own));
}
export function next(s,rng=Math.random){if(s.phase!=="shop")return false;const discarded=ownerDiscards(s);s.cpEffectEvents=[];delete s.reactionEvents;delete s.reactionPending;delete s.universalEvents;delete s.universalPending;delete s.infiltrationSwap;delete s.lastDeployment;delete s.aftonEvents;delete s.reconLog;delete s.discardReaction;delete s.sabotageLog;delete s.sabotagePending;delete s.mimicEvents;delete s.undyingRootsLog;delete s.undyingRootsPending;delete s.verdArtifacts;delete s.verdDiscardLog;delete s.symbiosisLog;delete s.symbiosisPending;s.players.forEach((p,i)=>{delete p.symbiosisChecked;delete p.symbiosisSlot;delete p.verdDiscardUsed;delete p.verdDiscardWasAvailable;delete p.undyingRootsChecked;p.ability=p.pending;delete p.offensiveLength;p.pending=null;p.revealed=[];delete p.intelInitial;p.reconPending=!!s.cfg.advancedReconDisruption&&p.faction==='Boffin'&&p.ability==='advanced';p.reconRefunded=false;delete p.sabotageArmed;p.discard=p.discard.map(resetGrowth);p.discard.push(...discarded[i].map(resetGrowth));let recovered=null;if(p.universalPick){if(!chooseDiscard(s,p,p.discard,p.ability,p.universalPick))throw Error('Universal discard selection changed');recordCpEffect(s,i,p.ability,'resolved',p.ability==='zombify'?'1 DISCARDED CARD RECOVERED · −2 ATTACK':'2 DISCARDED CARDS UPGRADED · +2 ATTACK EACH');if(p.ability==='zombify')recovered=p.hand.pop();delete p.universalPick}delete p.reverseCap;delete p.reverseUsed;delete p.universalBlocked;delete p.universalUsed;delete p.universalMinimum;delete p.universalDrone;delete p.universalHalf;if(p.faction===CRYSTALLINE)p.hand=p.hand.map(grow);p.played=[];delete p.fieldValues;delete p.pendingCopies;delete p.mimicExchangeUsed;delete p.secondDeploymentValue;delete p.counterUsed;delete p.cancelledQueen;delete p.cancelledDrone;delete p.singularityCancelled;delete p.extraPlayTriggers;delete p.allInCards;delete p.signatureRanks;delete p.infiltrationLost;delete p.swarmRefunded;const handBeforeDraw=p.hand.length,standardDraw=s.cfg.hand+(s.cfg.signatureCombos?(s.result?.details[i]?.signature?.nextDraw??0):0);draw(p,standardDraw+(p.ability==="growth"?1:0)-p.hand.length,rng);if(p.ability==="growth"){const extra=p.hand.length-handBeforeDraw>Math.max(0,standardDraw-handBeforeDraw);recordCpEffect(s,i,"growth",extra?"resolved":"missed",extra?"1 EXTRA CARD DRAWN":"NO EXTRA CARD DRAWN")}if(recovered!==null)p.hand.push(recovered);const hpBefore=p.life;p.life=Math.min(s.cfg.life,p.life+({regen:2,restore:6,ascend:8}[p.ability]||0));if(["regen","restore","ascend"].includes(p.ability))recordCpEffect(s,i,p.ability,p.life>hpBefore?"resolved":"missed",p.life>hpBefore?"+"+(p.life-hpBefore)+" HP RESTORED":"ALREADY AT MAXIMUM HP");p.remaining=({retreat:1,resource:2,recall:1,mutation:1,overclock:1}[p.ability]||0);});removeTargets(s,order);s.players.forEach((p,i)=>{if(s.cfg.infiltration){p.infiltrationReady=ownsInfiltration(p)&&p.ability===INFILTRATION.id&&p.hand.includes(2);p.infiltrationRefunded=p.ability===INFILTRATION.id&&!p.infiltrationReady;if(p.infiltrationRefunded){p.cp+=cpPrice(s.cfg,INFILTRATION.id,INFILTRATION.cost);recordCpEffect(s,i,INFILTRATION.id,'refunded','CP RETURNED',{privateOnly:true});p.ability=null}}});if(!s.cfg.phasedRounds){s.round++;for(const e of s.cpEffectEvents)e.round=s.round;s.leader=1-s.leader}for(const p of s.players)delete p.shareTheWealthRefunded;s.players.forEach((p,i)=>activateShareTheWealth(s,i));s.turn=s.leader;s.phase="prepare";trace(s,"draw",s.leader);if(s.cfg.reckoning===true){resolveReckoning(s);if(s.players.some(p=>p.life===0)){s.phase='end';s.winner=s.players[0].life===s.players[1].life?-1:s.players[0].life>s.players[1].life?0:1;s.endReason='reckoning';trace(s,'match-end');return true}}for(const e of s.aftonEvents??[])if(e.type==="assassin")trace(s,"remove-card",e.side,{rank:e.rank,ability:"assassin"});if(asymmetricMatch(s)||s.cfg.fullOffensive)roundRandom.set(s,rng);return true}
export function prepare(s,i,r,other,rng=Math.random){let p=s.players[i],k=p.hand.indexOf(r);if(s.phase!=="prepare"||!p.remaining||k<0)return false;if(["mutation","overclock"].includes(p.ability)){p.target=r;p.remaining=0;trace(s,'prepare',i,{ability:p.ability});return true}if(p.ability==="recall"){let j=p.discard.indexOf(other);if(j<0)return false;p.discard.splice(j,1);p.hand[k]=other;p.discard.push(r)}else{p.hand.splice(k,1);draw(p,1,rng);p.discard.push(r)}p.remaining--;recordCpEffect(s,i,p.ability,"resolved",p.ability==="recall"?"1 DISCARDED CARD RECOVERED":"HAND CARD EXCHANGED");trace(s,'prepare',i,{ability:p.ability});return true}
export function ready(s,rng=Math.random){if(s.phase!=="prepare"||nextRecon(s)!==null||s.discardReaction)return false;s.players.forEach((p,i)=>{if(p.ability===SWARM&&p.hand.filter(r=>printed(r)!==DEMON).length<3){p.cp+=4;recordCpEffect(s,i,SWARM,'refunded','4 CP RETURNED',{privateOnly:true});p.ability=null;p.swarmRefunded=true;trace(s,'ability-refund',i,{ability:SWARM,cost:4});}p.remaining=0;p.verdDiscardWasAvailable=verdDiscardChoices(s,i).length>0;let n=({surveil:1,analysis:3,advanced:13}[p.ability]||0);p.revealed=n?shuffle(s.players[1-i].hand,rng).slice(0,n):[];p.intelInitial=[...p.revealed];if(["surveil","analysis"].includes(p.ability)||p.ability==="advanced"&&!s.cfg.advancedReconDisruption)recordCpEffect(s,i,p.ability,p.revealed.length?"resolved":"missed",p.revealed.length?p.revealed.length+" OPPONENT CARD(S) REVEALED":"NO CARDS REVEALED")});s.phase="play";trace(s,"engagement-start",s.leader);if(asymmetricMatch(s)||shortEngagement(s)||s.players.some(p=>VERD_DISCARD_IDS.includes(p.ability)))advanceAlienTurn(s,s.leader);return true}
export function botPrepare(s,i,rng=Math.random){let p=s.players[i];while(p.remaining){let low=[...p.hand].sort((a,b)=>value(a)-value(b))[0],high=[...p.hand].sort((a,b)=>value(b)-value(a))[0];if(["mutation","overclock"].includes(p.ability)){prepare(s,i,high,null,rng);break}let best=[...p.discard].sort((a,b)=>value(b)-value(a))[0];if(p.ability==="recall"&&(!best||value(best)<=value(low)))break;if(!prepare(s,i,low,best,rng))break}}
// Maximize the round over legal sequences, treating the Queen draw as hidden.
// Counts are known from this player's own thirteen-card deck; never peek at order.
export function chooseAlienCard(s,i){
 const p=s.players[i];
 if(!p||!isAlien(p)||!canDeploy(p))return undefined;
 const pool=p.deck.length?p.deck:p.discard,counts=alienUnits.map(r=>pool.filter(c=>c===r&&canDeployRank(p,c)).length),total=counts.reduce((a,b)=>a+b,0),hand=alienUnits.map(r=>p.hand.filter(c=>c===r&&canDeployRank(p,c)).length),cache=new Map();
 const optimized=p.alienTier==='extinction', tier=p.alienTier, original=alienDeployed(p);
 function evaluate(cards){return cards.reduce((n,r)=>n+deployedValue(p,r),0)+alienBonuses(cards,tier,0).total}
 function future(h,played,actual,drawn){
  const key=[...h,...played,99,...actual,99,+drawn].join(',');
  if(cache.has(key))return cache.get(key);
  if(played.length>=limit(played.includes(QUEEN),played.filter(r=>r===DRONE).length)||!h.some(Boolean))return evaluate(actual);
  let best=-Infinity;for(let k=0;k<3;k++)if(h[k])best=Math.max(best,score(h,k,played,actual,drawn));cache.set(key,best);return best;
 }
 function score(h,k,played,actual,drawn){
  const r=alienUnits[k],left=[...h],next=[...played,r],cards=[...actual,r];left[k]--;
  if(r===QUEEN&&!drawn&&total){let expected=0,worst=Infinity;for(let j=0;j<3;j++)if(counts[j]){let refill=[...left];refill[j]++;const v=future(refill,next,cards,true);expected+=counts[j]/total*v;worst=Math.min(worst,v)}return optimized?expected*.85+worst*.15:expected}
  return future(left,next,cards,drawn);
 }
 let best=-Infinity,choice;for(const k of optimized?[2,0,1]:[0,2,1])if(hand[k]){let v=score(hand,k,original,p.played,original.includes(QUEEN));if(optimized&&k===2&&p.played.length===0)v+=.001;if(v>best+1e-9){best=v;choice=alienUnits[k]}}
 return choice;
}
// Warp World reverses the real final total, not the printed card values.
export function warpBotCard(s,i){
 const p=s.players[i],q=s.players[1-i],enemy={faction:q.faction,played:[...q.played],fieldValues:q.played.map((r,k)=>deployedValue(q,r,k)),alienTier:q.alienTier,biomass:q.biomass??0},legal=p.hand.filter(r=>canDeployRank(p,r));
 let best=Infinity,choice=legal[0],visits=0;
 function walk(played,hand,first){
  const candidate={...p,played,hand};
  if(++visits>20000)return;
  const options=played.length<deploymentLimit(candidate)?[...new Set(hand.filter(r=>canDeployRank(candidate,r)))]:[];
  if(!options.length){
   const total=breakdown(candidate,enemy,s.cfg).total-breakdown(enemy,candidate,s.cfg).total;
   // A Queen draw may add a mandatory unknown deployment: conservatively account for it.
   const missing=Math.max(0,deploymentLimit(candidate)-played.length);
   const score=total+missing*7;
   if(score<best){best=score;choice=first}
   return;
  }
  for(const r of options){const rest=[...hand];rest.splice(rest.indexOf(r),1);walk([...played,r],rest,first??r)}
 }
 walk([...p.played],[...p.hand],undefined);return choice;
}
export function botCard(s,i,style="adaptive"){if(s.cfg.universal&&warpActive(s.players))return warpBotCard(s,i);if(s.cfg.universal&&(s.players[i].hand.some(tagged)||s.players[i].universalBlocked?.length||s.players.some(p=>p.ability==='warp-world'))){const p=s.players[i],sign=warpActive(s.players)?1:-1;return p.hand.filter(r=>canDeployRank(p,r)).sort((a,b)=>sign*(value(a)-value(b)))[0]}if(s.cfg.aftonStraight&&s.players[i].faction==="Afton Down"){const r=straightBotRank(s.players[i],value);if(r!==null)return r;}if(isNewRace(s.players[i])||isNewRace(s.players[1-i]))return raceBotCard(s,i,style);if(isAlien(s.players[i]))return chooseAlienCard(s,i);let p=s.players[i],o=s.players[1-i],last=p.played.at(-1);let score=r=>value(r)+(r===p.target?(p.ability==="overclock"?4:2):0)+(p.faction==="Diamonds"&&!p.played.length&&o.played.length&&order(r)<order(o.played[0])?3:0)+(p.faction==="Verd"&&last<r?(p.ability==="overgrowth"?2:1):0)+(p.faction==="Boffin"&&last>r?1:0)+(!s.cfg.aftonStraight&&p.faction==="Afton Down"&&o.played.includes(r)?2:0)+(!s.cfg.aftonStraight&&p.faction==="Afton Down"&&p.revealed.includes(r)?0.8:0)-(style==="investor"&&s.round<3&&r>=10?3:0);return [...p.hand].sort((a,b)=>score(b)-score(a)||b-a)[0]}
export function botBuy(s,i,style="adaptive"){let p=s.players[i];if(isAlien(p)){const id=p.cp>=4&&p.hand.filter(r=>r!==DEMON).length>=2?SWARM:null;return id&&buy(s,i,id)?id:null;}if(style==="investor"&&s.round<3&&p.life>7)return null;let choices=shopFor(p.faction,s.cfg).filter(x=>x.cost<=p.cp);if(style==="defender"||p.life<=7){let d=choices.filter(x=>["shield","iron","regen","restore","ascend"].includes(x.id));if(d.length)choices=d}if(style==="adaptive"&&s.round<3&&p.life>15&&p.cp>=5&&p.faction!=="Afton Down")return null;if(p.faction==="Afton Down"&&p.life===s.cfg.life)choices=choices.filter(x=>!["regen","restore"].includes(x.id));choices.sort((a,b)=>b.cost-a.cost);if(choices.length&&buy(s,i,choices[0].id))return choices[0].id;return null}
export function simulate(f,styles,rng=Math.random,cfg={}){let s=start(f,cfg,rng);while(s.phase!=="end"){if(s.phase==="resolve"){beginCommand(s)}else if(s.phase==="shop"){s.players.forEach((p,i)=>botBuy(s,i,styles[i]));next(s,rng)}else if(s.phase==="prepare"){while(s.discardReaction||nextRecon(s)!==null){if(s.discardReaction){const {side,rank}=s.discardReaction;resolveSecondChance(s,side,canUseSecondChance(s,side)&&value(rank)>2)}else botRecon(s,nextRecon(s))}s.players.forEach((p,i)=>botPrepare(s,i,rng));ready(s,rng)}else {if(s.reactionPending){if(!botReaction(s))throw Error('Reaction stalled');continue;}if(s.universalPending){if(!botUniversal(s))throw Error('Universal choice stalled');continue;}if(s.symbiosisPending){if(!botSymbiosisSacrifice(s))throw Error('Symbiosis stalled');continue;}if(s.sabotagePending){const target=s.sabotagePending.target;if(!chooseSabotageDiscard(s,target,botSabotageSlot(s,target)))throw Error('Sabotage stalled');continue;}if(s.undyingRootsPending){if(!botUndyingRoots(s))throw Error('Roots stalled');continue;}const i=s.turn,r=botCard(s,i,styles[i]);if(!play(s,i,r,rng))throw Error('Simulation stalled');}}return s}

// Uses only public deployments and own hand. Retain lower crystals when it is safe; exploit known Mimic values.
export function raceBotCard(s,i,style='adaptive'){if(s.cfg.aftonStraight&&s.players[i].faction==='Afton Down'){const r=straightBotRank(s.players[i],value);if(r!==null)return r;}
 const p=s.players[i],o=s.players[1-i],legal=p.hand.filter(r=>canDeployRank(p,r));if(!legal.length)return undefined;
 if(isAlien(p))return chooseAlienCard(s,i);
 const final=s.round===s.cfg.rounds,pressure=p.life<=6,aggressive=style==='aggressive'||style==='overpowered'||final||pressure;
 const reserve=final?0:style==='conservative'?1.8:style==='recruit'?.3:1.1;
 const score=r=>{
 let v=value(r);
 if(p.faction===MIMICS){if(r===M4)v=o.secondDeploymentValue??(o.played.length>=2?deployedValue(o,o.played[1],1):7);if(r===M8&&!p.mimicExchangeUsed&&o.played.length){const enemy=deployedValue(o,o.played.at(-1),o.played.length-1);v=2*enemy-8;}}
 if(p.faction===CRYSTALLINE&&!aggressive)v-=reserve*(3-(r-resetGrowth(r)));
 if(usesCP(p)){const last=p.played.at(-1);if(p.faction==='Verd'&&last<r)v++;if(p.faction==='Boffin'&&last>r)v++;if(p.faction==='Diamonds'&&!p.played.length&&o.played.length&&order(r)<order(o.played[0]))v+=3;if(!s.cfg.aftonStraight&&p.faction==='Afton Down'&&o.played.some(x=>order(x)===order(r)))v+=2;if(r===p.target)v+=p.ability==='overclock'?4:2;
 if(!s.cfg.aftonStraight&&[2,3,4].includes(r)&&p.played.every(x=>[2,3,4].includes(x))&&[2,3,4].every(x=>p.played.includes(x)||p.hand.includes(x)))v+=6;}
 return v;
 };return legal.sort((a,b)=>score(b)-score(a)||value(b)-value(a))[0];
}
