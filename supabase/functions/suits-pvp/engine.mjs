import {cpPrice,pricedAbility,pricedCatalog,fogOfWarFor} from './cp-economy-v1122.mjs';
import {aftonStraightPoints,aftonHarmonyPoints,straightBotRank} from './afton-straight-v1118.mjs';
import {PREDATOR,PREDATOR_DECK,isPredator,predatorValue,predatorScore,nextPredatorStreak} from './predator-v1043.mjs';
import {trace} from './match-replay-v1075.mjs';
import {COUNTERMEASURE,ASSASSIN,counterCard,removeTargets} from './afton-abilities-v1072.mjs';
import {smallStraightPoints} from './small-straight-v1037.mjs';
// SUITS v1.0.17: optional Infiltration tactical operation and the Alien Collective.
export const factions=["Diamonds","Verd","Afton Down","Boffin"];
export const ALIEN="Alien Collective";
export const socialFactions=[...factions,ALIEN,PREDATOR];
export const SWARM='swarm-ascendancy';
export const DRONE=106, DEMON=108, QUEEN=103;
const alienUnits=[DRONE,DEMON,QUEEN];
const alienValues={ [DRONE]:6,[DEMON]:8,[QUEEN]:3 };
const alienLabels={ [DRONE]:"Drone",[DEMON]:"Demon",[QUEEN]:"Queen" };
export function alienBonuses(cards,tier='scout',biomass=0){
 const drones=cards.filter(r=>r===DRONE).length,demons=cards.filter(r=>r===DEMON).length,queen=cards.includes(QUEEN),enabled=tier!=='scout';
 const swarm=enabled?Math.max(0,drones-1):0,predatory=enabled&&demons>=2?2:0,hive=enabled&&queen?drones:0,evolution=['invasion','extinction'].includes(tier)?Math.min(tier==='extinction'?4:3,Math.floor((biomass+1)/2)+(tier==='extinction'&&biomass>=3?1:0)):0;
 const synergy=Math.min(tier==='extinction'?3:2,swarm+predatory+hive);
 return {swarm,predatory,hive,synergy,evolution,total:synergy+evolution};
}

const alienDeck=[...Array(7).fill(DRONE),...Array(5).fill(DEMON),QUEEN];
const isAlien=p=>p.faction===ALIEN;
const alienMatch=s=>s.players.some(p=>isAlien(p)||isPredator(p));
export const canDeployRank=(p,r)=>!(p.ability===SWARM&&r===DEMON);
export const deployedValue=(p,r)=>value(r)+(p.ability===SWARM&&r===DRONE?1:0);
const roundRandom=new WeakMap();
export const defaults={life:15,rounds:5,hand:5,income:5,damagePerPoint:1,infiltration:false};
const item=(id,name,cost,desc)=>({id,name,cost,desc});
export const shops={
[ALIEN]:[item(SWARM,'Swarm Ascendancy',4,'Drones score 7 this engagement. Demons cannot deploy. Refunded if fewer than three legal cards remain at combat start.')],
Diamonds:[item("retreat","Tactical Retreat",2,"Exchange one card before deployment."),item("shield","Fortification",4,"Absorb 3 damage."),item("recall","Veteran Recall",5,"Recover a discarded card, replacing one in hand."),item("elite","Elite Forces",10,"+5 score."),item("iron","Iron Fortress",15,"Absorb up to 10 damage.")],
Verd:[item("mutation","Mutation",2,"Select a card to gain +2 score if deployed."),item("growth","Rapid Growth",4,"Draw one extra card."),item("overgrowth","Overgrowth",5,"Double your ascending bonus."),item("predatory","Predatory Instinct",10,"+6 score."),item("apex","Apex Evolution",15,"+3 per deployed card.")],
"Afton Down":[item("regen","Regeneration",2,"Restore 2 HP."),COUNTERMEASURE,item("harmony","Collective Harmony",5,"Matching bonus cap becomes 6."),item("restore","Restoration",10,"Restore 6 HP."),ASSASSIN],
Boffin:[item("surveil","Surveillance",2,"Reveal one random enemy card."),item("analysis","Data Analysis",4,"Reveal three random enemy cards."),item("overclock","Overclock",5,"Select a card to gain +4 score if deployed."),item("advanced","Advanced Recon",10,"Reveal the entire enemy hand."),item("singularity","Singularity",15,"Double highest deployed card value.")]};
const legacyAfton=[item("regen","Regeneration",2,"Restore 2 HP."),item("resource","Resource Exchange",4,"Exchange up to two cards."),item("harmony","Collective Harmony",5,"Matching bonus cap becomes 6."),item("restore","Restoration",10,"Restore 6 HP."),item("ascend","Collective Ascension",15,"Restore 8 HP and absorb 4 damage.")];
export const shopFor=(f,cfg)=>{const items=f==="Afton Down"&&!cfg?.aftonAbilities?legacyAfton:shops[f]||[];return pricedCatalog(cfg?.aftonStraight&&f==="Afton Down"?items.map(x=>x.id==="harmony"?{...x,desc:"Completed straights gain an additional +3 score."}:x):items,cfg);};
export const INFILTRATION={id:'infiltration',name:'Infiltration',cost:10,desc:'On a reply, deploy a 2 from your pre-round hand to swap it with the enemy card that just landed.'};
function operationEnabled(s,round){return s.cfg.infiltration&&round>=3}
export function infiltrationShop(s,i){
 if(!s?.players?.[i]||!s.cfg.infiltration||(isAlien(s.players[i])||isPredator(s.players[i]))||(s.cfg.infiltrationFaction&&s.players[i].faction!==s.cfg.infiltrationFaction)||s.phase!=='shop')return null;
 const p=s.players[i],round=s.round+1;
 const reason=!operationEnabled(s,round)?'Available from Round 3.':1-s.leader===i?'Opponent must lead next.':p.cp<cpPrice(s.cfg,INFILTRATION.id,INFILTRATION.cost)?'Need '+cpPrice(s.cfg,INFILTRATION.id,INFILTRATION.cost)+' CP.':p.pending?'One purchase per round.':'';
 return {...pricedAbility(INFILTRATION,s.cfg),reason};
}
export function infiltrationTarget(s,i){
 const p=s?.players?.[i],opp=s?.players?.[1-i];
 if(!p||!opp||isAlien(p)||isPredator(p)||(s.cfg.infiltrationFaction&&p.faction!==s.cfg.infiltrationFaction)||!operationEnabled(s,s.round)||s.phase!=='play'||s.turn!==i||s.leader===i||p.ability!==INFILTRATION.id||!p.infiltrationReady||!p.hand.includes(2)||p.played.length>=3||opp.played.length<=p.played.length||s.lastDeployment?.side!==1-i)return null;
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
 opp.played[target.slot]=2;
 return play(s,i,2,undefined,target.rank);
}
function ownerDiscards(s){
 const cards=s.players.map(p=>[...p.played]),swap=s.infiltrationSwap;
 if(swap){
  cards[swap.side][swap.ownSlot]=2;
  cards[1-swap.side][swap.enemySlot]=swap.rank;
 }
 return cards;
}
export const value=r=>alienValues[r]??predatorValue(r)??(r===14?11:Math.min(r,10));
export const label=r=>alienLabels[r]??predatorValue(r)?.toString()??({11:"J",12:"Q",13:"K",14:"A"}[r]||String(r));
export function shuffle(a,rng=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const order=r=>alienValues[r]??predatorValue(r)??r;
export function bonus(f,a,b,cfg={}){if(f===ALIEN||f===PREDATOR)return 0;if(f==="Diamonds")return order(a[0])<order(b[0])?3:0;if(f==="Afton Down"&&cfg.aftonStraight)return aftonStraightPoints(a);if(f==="Afton Down")return Math.min(3,2*[...new Set(a)].filter(x=>b.includes(x)).length);return Number(f==="Verd"?a[0]<a[1]:a[0]>a[1])+Number(f==="Verd"?a[1]<a[2]:a[1]>a[2])}
export function draw(p,n,rng){while(n-- >0){if(!p.deck.length){p.deck=shuffle(p.discard,rng);p.discard=[]}if(!p.deck.length)break;p.hand.push(p.deck.pop())}}

export function start(f=["Diamonds","Verd"],cfg={},rng=Math.random){cfg={...defaults,...cfg};cfg.fogOfWar=fogOfWarFor(f,cfg);let players=f.map(faction=>({faction,...(faction===ALIEN?{alienTier:'swarm',biomass:0}:{}),...(faction===PREDATOR?{lossStreak:0}:{}),life:cfg.life,cp:0,hand:[],deck:shuffle(faction===ALIEN?alienDeck:faction===PREDATOR?PREDATOR_DECK:Array.from({length:13},(_,i)=>i+2),rng),discard:[],played:[],ability:null,target:null,remaining:0,revealed:[],pending:null}));players.forEach(p=>draw(p,cfg.hand,rng));let leader=Math.floor(rng()*2);const state={cfg,players,round:1,leader,turn:leader,phase:"play",log:[],result:null,winner:null};if(alienMatch(state)){roundRandom.set(state,rng);advanceAlienTurn(state,leader)}return state}
export function breakdown(p,opp,cfg={}){let a=p.played,b=opp.played,id=p.ability,base=a.reduce((t,r)=>t+deployedValue(p,r),0),alien=isAlien(p)?alienBonuses(a,p.alienTier,0):null,predator=isPredator(p)?predatorScore(p):null,faction=alien?.total??predator?.total??bonus(p.faction,a,b,cfg),upgrade=0;if(id==="overgrowth")upgrade+=faction;if(id==="harmony"&&cfg.aftonStraight)upgrade+=aftonHarmonyPoints(a);else if(id==="harmony")upgrade+=Math.min(6,2*[...new Set(a)].filter(r=>b.includes(r)).length)-faction;if(id==="elite")upgrade+=5;if(id==="predatory")upgrade+=6;if(id==="apex")upgrade+=9;if(id==="singularity"&&!p.singularityCancelled&&a.length)upgrade+=Math.max(...a.map(value));if(a.includes(p.target))upgrade+=id==="mutation"?2:id==="overclock"?4:0;const smallStraight=cfg.aftonStraight||isAlien(p)||isPredator(p)?0:smallStraightPoints(a,cfg);return {base,faction,upgrade,...(smallStraight?{smallStraight}:{}),total:base+faction+upgrade+smallStraight,...(alien?{alien}:{}),...(predator?{predator}:{})}}
export const rawDamage=margin=>Math.max(0,margin);
// Extra deployments are earned independently. Both triggers can occur only once.
function limit(queen,drones){return 3+Number(queen)+Number(drones>=3)}
function alienDeployed(p){const x=p.infiltrationLost;return x?p.played.map((r,i)=>i===x.slot?x.rank:r):p.played}
export function deploymentLimit(p){
 if(isPredator(p))return 2;
 if(!isAlien(p))return 3;
 const played=alienDeployed(p);
 return limit(played.includes(QUEEN)&&!p.cancelledQueen,p.cancelledDrone?0:played.filter(r=>r===DRONE).length);
}
function canDeploy(p){return p.hand.some(r=>canDeployRank(p,r))&&p.played.length<deploymentLimit(p)}
function advanceAlienTurn(s,preferred){
 if(canDeploy(s.players[preferred]))s.turn=preferred;
 else if(canDeploy(s.players[1-preferred]))s.turn=1-preferred;
 else resolve(s);
}
function playClassic(s,i,r,deployed=r){if(s.phase!=="play"||s.turn!==i)return false;let p=s.players[i],k=p.hand.indexOf(r);if(k<0||p.played.length===3)return false;p.hand.splice(k,1);p.played.push(deployed);trace(s,"deploy",i,{rank:deployed,slot:p.played.length-1});checkCardBoost(s,i,r);if(s.cfg.infiltration)s.lastDeployment={side:i};s.players[1-i].revealed=s.players[1-i].revealed.filter(x=>x!==r);if(s.players.every(p=>p.played.length===3))resolve(s);else s.turn=1-i;return true}
function checkCardBoost(s,i,rank){
 const p=s.players[i];
 if(rank===p.target&&["mutation","overclock"].includes(p.ability)&&trackedCounter(s,i,p.ability,rank))p.target=null;
}
function trackedCounter(s,i,effect,rank){
 if(!counterCard(s,i,effect,rank))return false;
 trace(s,'cancel-ability',1-i,{ability:effect});
 return true;
}
const shortEngagement=s=>s.players.some(p=>p.hand.length+p.played.length<3);
export function play(s,i,r,rng=roundRandom.get(s)||Math.random,deployed=r){
 if(!s.players[i]||!canDeployRank(s.players[i],r))return false;
 if(!alienMatch(s)&&!shortEngagement(s))return playClassic(s,i,r,deployed);
 if(s.phase!=="play"||s.turn!==i)return false;
 const p=s.players[i],opponent=s.players[1-i];
 const k=p.hand.indexOf(r);
 if(k<0||!canDeploy(p))return false;
 p.hand.splice(k,1);
 p.played.push(deployed);
 trace(s,"deploy",i,{rank:deployed,slot:p.played.length-1});
 checkCardBoost(s,i,r);
 if(s.cfg.infiltration)s.lastDeployment={side:i};
 if(!p.hand.includes(r))opponent.revealed=opponent.revealed.filter(x=>x!==r);
 else {
  const shown=opponent.revealed.indexOf(r);
  if(shown>=0)opponent.revealed.splice(shown,1);
 }
 const queen=isAlien(p)&&r===QUEEN;
 const thirdDrone=isAlien(p)&&r===DRONE&&alienDeployed(p).filter(rank=>rank===DRONE).length===3;
 if(queen&&trackedCounter(s,i,'queen',r))p.cancelledQueen=true;
 if(thirdDrone&&trackedCounter(s,i,'drone',r))p.cancelledDrone=true;
 if(isAlien(p)&&(queen&&!p.cancelledQueen||thirdDrone&&!p.cancelledDrone))(p.extraPlayTriggers??=[]).push(queen?'queen':'drone');
 if(queen&&!p.cancelledQueen){draw(p,1,rng);trace(s,'extra-play',i,{ability:'queen'});}
 if(thirdDrone&&!p.cancelledDrone)trace(s,'extra-play',i,{ability:'drone'});
 advanceAlienTurn(s,queen&&!p.cancelledQueen?i:1-i);
 return true;
}
function resolve(s){
 for(const [i,p] of s.players.entries()){
  if(p.ability!=='singularity'||!p.played.length)continue;
  const strongest=p.played.reduce((a,b)=>order(b)>order(a)?b:a);
  if(trackedCounter(s,i,'singularity',strongest))p.singularityCancelled=true;
 }
 let [a,b]=s.players;let details=s.players.map((p,i)=>breakdown(p,s.players[1-i],s.cfg)),scores=details.map(x=>x.total),shields=s.players.map(p=>({shield:3,iron:10,ascend:4}[p.ability]||0)),damage=scores.map((v,i)=>Math.max(0,rawDamage(scores[1-i]-v)-shields[i]));s.players.forEach((p,i)=>p.life=Math.max(0,p.life-damage[i]));s.result={round:s.round,scores,details,damage,rawDamage:scores.map((v,i)=>rawDamage(scores[1-i]-v)),blocked:scores.map((v,i)=>Math.min(shields[i],rawDamage(scores[1-i]-v))),cards:s.players.map(p=>[...p.played]),life:s.players.map(p=>p.life),abilities:s.players.map(p=>p.ability),targets:s.players.map(p=>p.target),...(s.players.some(isAlien)?{extraPlayTriggers:s.players.map(p=>[...(p.extraPlayTriggers??[])])}:{}),...(s.aftonEvents?.length?{aftonEvents:[...s.aftonEvents]}:{}),...(s.infiltrationSwap?{infiltration:{...s.infiltrationSwap}}:{})};s.log.push(s.result);trace(s,"resolve");s.players.forEach((p,i)=>{if(isPredator(p))p.lossStreak=nextPredatorStreak(p.lossStreak,scores[i],scores[1-i])});if(a.life===0||b.life===0||s.round===s.cfg.rounds){s.phase="end";s.winner=a.life===b.life?-1:a.life>b.life?0:1;trace(s,"match-end");return}const hiveSide=s.players.findIndex((p,i)=>isAlien(p)&&!isAlien(s.players[1-i])&&!isPredator(s.players[1-i])&&alienDeployed(p).filter(r=>r===DEMON).length>=2);if(hiveSide>=0)s.result.hiveInterference={side:hiveSide,affected:1-hiveSide,normal:s.cfg.income,awarded:Math.min(3,s.cfg.income)};s.players.forEach((p,i)=>{if(!isPredator(p))p.cp+=s.result.hiveInterference?.affected===i?s.result.hiveInterference.awarded:s.cfg.income;p.pending=null;p.ability=null;p.target=null;p.remaining=0;p.revealed=[]});s.phase="shop";trace(s,"round-income")}
export function buy(s,i,id){let p=s.players[i],x=id===INFILTRATION.id?infiltrationShop(s,i):shopFor(p.faction,s.cfg).find(x=>x.id===id);if(s.phase!=="shop"||!x||x.reason||p.pending||p.cp<x.cost)return false;p.cp-=x.cost;p.pending=id;trace(s,"purchase",i,{ability:id,cost:x.cost,round:s.round+1});return true}
export function next(s,rng=Math.random){if(s.phase!=="shop")return false;const discarded=ownerDiscards(s);delete s.infiltrationSwap;delete s.lastDeployment;delete s.aftonEvents;s.players.forEach((p,i)=>{p.ability=p.pending;p.pending=null;p.revealed=[];delete p.intelInitial;p.discard.push(...discarded[i]);p.played=[];delete p.counterUsed;delete p.cancelledQueen;delete p.cancelledDrone;delete p.singularityCancelled;delete p.infiltrationLost;delete p.extraPlayTriggers;delete p.swarmRefunded;draw(p,s.cfg.hand+(p.ability==="growth"?1:0)-p.hand.length,rng);p.life=Math.min(s.cfg.life,p.life+({regen:2,restore:6,ascend:8}[p.ability]||0));p.remaining=({retreat:1,resource:2,recall:1,mutation:1,overclock:1}[p.ability]||0);});removeTargets(s,order);s.players.forEach(p=>{if(s.cfg.infiltration){p.infiltrationReady=p.ability===INFILTRATION.id&&p.hand.includes(2);p.infiltrationRefunded=p.ability===INFILTRATION.id&&!p.infiltrationReady;if(p.infiltrationRefunded){p.cp+=cpPrice(s.cfg,INFILTRATION.id,INFILTRATION.cost);p.ability=null}}});s.round++;s.leader=1-s.leader;s.turn=s.leader;s.phase="prepare";trace(s,"draw",s.leader);for(const e of s.aftonEvents??[])if(e.type==="assassin")trace(s,"remove-card",e.side,{rank:e.rank,ability:"assassin"});if(alienMatch(s))roundRandom.set(s,rng);return true}
export function prepare(s,i,r,other,rng=Math.random){let p=s.players[i],k=p.hand.indexOf(r);if(s.phase!=="prepare"||!p.remaining||k<0)return false;if(["mutation","overclock"].includes(p.ability)){p.target=r;p.remaining=0;trace(s,'prepare',i,{ability:p.ability});return true}if(p.ability==="recall"){let j=p.discard.indexOf(other);if(j<0)return false;p.discard.splice(j,1);p.hand[k]=other;p.discard.push(r)}else{p.hand.splice(k,1);draw(p,1,rng);p.discard.push(r)}p.remaining--;trace(s,'prepare',i,{ability:p.ability});return true}
export function ready(s,rng=Math.random){if(s.phase!=="prepare")return false;s.players.forEach((p,i)=>{if(p.ability===SWARM&&p.hand.filter(r=>r!==DEMON).length<3){p.cp+=4;p.ability=null;p.swarmRefunded=true;trace(s,'ability-refund',i,{ability:SWARM,cost:4})}p.remaining=0;let n=({surveil:1,analysis:3,advanced:13}[p.ability]||0);p.revealed=n?shuffle(s.players[1-i].hand,rng).slice(0,n):[];p.intelInitial=[...p.revealed]});s.phase="play";trace(s,"engagement-start",s.leader);if(alienMatch(s)||shortEngagement(s))advanceAlienTurn(s,s.leader);return true}
export function botPrepare(s,i,rng=Math.random){let p=s.players[i];while(p.remaining){let low=[...p.hand].sort((a,b)=>value(a)-value(b))[0],high=[...p.hand].sort((a,b)=>value(b)-value(a))[0];if(["mutation","overclock"].includes(p.ability)){prepare(s,i,high,null,rng);break}let best=[...p.discard].sort((a,b)=>value(b)-value(a))[0];if(p.ability==="recall"&&(!best||value(best)<=value(low)))break;if(!prepare(s,i,low,best,rng))break}}
// Maximize the round over legal sequences, treating the Queen draw as hidden.
// Counts are known from this player's own thirteen-card deck; never peek at order.
export function chooseAlienCard(s,i){
 const p=s.players[i];
 if(!p||!isAlien(p)||!canDeploy(p))return undefined;
 const drawPool=p.deck.length?p.deck:p.discard;
 const drawCounts=alienUnits.map(r=>drawPool.filter(c=>c===r&&canDeployRank(p,c)).length);
 const drawTotal=drawCounts.reduce((n,m)=>n+m,0);
 const hand=alienUnits.map(r=>p.hand.filter(c=>c===r&&canDeployRank(p,c)).length);
 const cached=new Map();
 function future(cards,played,drones,queen){
  if(played>=limit(queen,drones))return 0;
  const key=[...cards,played,drones,+queen].join(",");
  if(cached.has(key))return cached.get(key);
  let best=0;
  for(let index=0;index<3;index++)if(cards[index])best=Math.max(best,score(cards,index,played,drones,queen));
  cached.set(key,best);
  return best;
 }
 function score(cards,index,played,drones,queen){
  const r=alienUnits[index],left=[...cards];
  left[index]--;
  if(r===QUEEN&&drawTotal){
   let expected=0;
   for(let k=0;k<3;k++)if(drawCounts[k]){
    const refill=[...left];
    refill[k]++;
    expected+=drawCounts[k]/drawTotal*future(refill,played+1,drones,true);
   }
   return deployedValue(p,r)+expected;
  }
  return deployedValue(p,r)+future(left,played+1,drones+Number(r===DRONE),queen||r===QUEEN);
 }
 const played=p.played.length,original=alienDeployed(p),drones=original.filter(r=>r===DRONE).length,queen=original.includes(QUEEN);
 let best=-Infinity,choice;
 // Break ties in favor of revealing the swarm one deployment at a time.
 for(const index of [0,2,1])if(hand[index]){
  const points=score(hand,index,played,drones,queen);
  if(points>best+1e-9){best=points;choice=alienUnits[index]}
 }
 return choice;
}
export function botCard(s,i,style="adaptive"){if(s.cfg.aftonStraight&&s.players[i].faction==="Afton Down"){const r=straightBotRank(s.players[i],value);if(r!==null)return r;}if(isAlien(s.players[i]))return chooseAlienCard(s,i);let p=s.players[i],o=s.players[1-i],last=p.played.at(-1);let score=r=>value(r)+(r===p.target?(p.ability==="overclock"?4:2):0)+(p.faction==="Diamonds"&&!p.played.length&&o.played.length&&order(r)<order(o.played[0])?3:0)+(p.faction==="Verd"&&last<r?(p.ability==="overgrowth"?2:1):0)+(p.faction==="Boffin"&&last>r?1:0)+(!s.cfg.aftonStraight&&p.faction==="Afton Down"&&o.played.includes(r)?2:0)+(!s.cfg.aftonStraight&&p.faction==="Afton Down"&&p.revealed.includes(r)?0.8:0)-(style==="investor"&&s.round<3&&r>=10?3:0);return [...p.hand].sort((a,b)=>score(b)-score(a)||b-a)[0]}
export function botBuy(s,i,style="adaptive"){let p=s.players[i];if(style==="investor"&&s.round<3&&p.life>7)return null;let choices=shopFor(p.faction,s.cfg).filter(x=>x.cost<=p.cp);if(style==="defender"||p.life<=7){let d=choices.filter(x=>["shield","iron","regen","restore","ascend"].includes(x.id));if(d.length)choices=d}if(style==="adaptive"&&s.round<3&&p.life>15&&p.cp>=5&&p.faction!=="Afton Down")return null;if(p.faction==="Afton Down"&&p.life===s.cfg.life)choices=choices.filter(x=>!["regen","restore"].includes(x.id));choices.sort((a,b)=>b.cost-a.cost);if(choices.length&&buy(s,i,choices[0].id))return choices[0].id;return null}
export function simulate(f,styles,rng=Math.random,cfg={}){let s=start(f,cfg,rng);while(s.phase!=="end"){if(s.phase==="shop"){s.players.forEach((p,i)=>botBuy(s,i,styles[i]));next(s,rng)}else if(s.phase==="prepare"){s.players.forEach((p,i)=>botPrepare(s,i,rng));ready(s,rng)}else if(!play(s,s.turn,botCard(s,s.turn,styles[s.turn]),rng))throw Error('Simulation stalled')}return s}

