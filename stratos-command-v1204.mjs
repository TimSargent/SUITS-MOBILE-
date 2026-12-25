// Solo STRATOS policy. Estimates use own cards and public observations only.
// Opponent hand contents, deck order and pending purchases are never inspected.
import {ALIEN,DRONE,DEMON,QUEEN,CRYSTALLINE,MIMICS,PREDATOR,value,deployedValue,breakdown,universalShop,chooseUniversal,canDeployRank} from './suits-core.mjs';
import {CRYSTAL_DECK,MIMIC_DECK,grow} from './new-races-v1109.mjs';
import {PREDATOR_DECK} from './predator-v1043.mjs';
import {abilityAllowed} from './adaptive-arsenal-v1105.mjs';
import {equipped} from './deck-loadouts-v1156.mjs';
import {printed,warpActive} from './universal-abilities-v1155.mjs';
export const BALANCE_SEASON='reactions-stratos-2026-12';
export const STRATOS_POLICY='xp-matched-v3';
const rankDeck=f=>f===ALIEN?[...Array(7).fill(DRONE),...Array(5).fill(DEMON),QUEEN]:f===CRYSTALLINE?[...CRYSTAL_DECK]:f===MIMICS?[...MIMIC_DECK]:f===PREDATOR?[...PREDATOR_DECK]:Array.from({length:13},(_,i)=>i+2);
const mean=a=>a.length?a.reduce((n,x)=>n+x,0)/a.length:0;
const legal=(s,i,id)=>abilityAllowed(s,i,id)&&equipped(s,i,id);
const removes=id=>['boomerang','systems-sabotage'].includes(id);
const observedRemoval=(s,i)=>s.log.some(r=>removes(r.abilities?.[1-i])||r.reactionEvents?.some(e=>e.side===i&&removes(e.source))||r.sabotage?.some(e=>e.side===1-i||e.actor===1-i));
export function reactionReserve(s,i=1){
 const p=s.players[i];
 if(!s.cfg.combatReactions||!observedRemoval(s,i))return 0;
 if(legal(s,i,'reverse')&&p.cp>=4)return 4;
 return legal(s,i,'ghost')&&p.cp>=2&&!p.ghostRemaining?2:0;
}
// Enumerate combinations rather than reading the opponent's actual future draw.
function samples(pool,count,retained=[]){
 const out=[],n=Math.min(Math.max(0,count),pool.length);
 function walk(start,pick){
  if(pick.length===n){out.push([...retained,...pick]);return}
  for(let k=start;k<=pool.length-(n-pick.length);k++)walk(k+1,[...pick,pool[k]]);
 }
 walk(0,[]);return out;
}
function projection(hand,p,cfg={}){
 const values=hand.map(value).sort((a,b)=>a-b),n=p.faction===PREDATOR?2:3;
 // Alien Queen grants an extra deployment; triple Drone can do so too.
 const high=values.slice(-n),low=values.slice(0,n);
 let hi=high.reduce((a,b)=>a+b,0),lo=low.reduce((a,b)=>a+b,0);
 if(p.faction===ALIEN&&hand.map(printed).includes(QUEEN)){
  // Queen isn't automatically an advantage in lowest-score-wins rounds.
  const rest=values.filter((_,i)=>i!==values.indexOf(value(QUEEN)));
  hi=Math.max(hi,value(QUEEN)+rest.slice(-3).reduce((a,b)=>a+b,0));
  if(low.includes(value(QUEEN)))lo+=values[n]??0;
 }
 if(['Diamonds','Verd','Boffin','Afton Down','Crystalline','Mimics'].includes(p.faction)&&hand.length>=n){
  hi=-Infinity;lo=Infinity;
  // No enemy hand, chosen ability or target: only neutral reference openings for Diamonds.
  const reference=[8,10,12],neutral={played:reference};
  for(const cards of samples(hand,n)){
   const asc=[...cards].sort((a,b)=>a-b),desc=[...asc].reverse();
   const orderings=[asc,desc,[asc[1],asc[0],asc[2]],[asc[1],asc[2],asc[0]],[asc[0],asc[2],asc[1]],[asc[2],asc[0],asc[1]]];
   for(const played of orderings){
    const candidate={faction:p.faction,played,ability:null};
    const total=breakdown(candidate,neutral,cfg).total;
    hi=Math.max(hi,total);lo=Math.min(lo,total);
   }
  }
 }
 if(p.faction===ALIEN){hi+=p.alienTier==='scout'?0:1;lo+=p.alienTier==='scout'?0:1}
 return {high:hi,low:lo,bounce:Math.max(0,(high.at(-1)??0)-(values.length>n?values.at(-n-1):0))};
}
function expected(hands,p,cfg){const rows=hands.map(h=>projection(h,p,cfg));return Object.fromEntries(['high','low','bounce'].map(key=>[key,mean(rows.map(x=>x[key]))]))}
// Each full-deck forecast enumerates all possible hands. It only depends on
// public rules, faction and tier. Do not cache retained cards or observed hands.
const forecasts=new Map();
function publicForecast(p,n,cfg){
 const key=JSON.stringify([p.faction,p.alienTier,n,cfg.aftonStraight,cfg.aftonExpanded,cfg.smallStraight,cfg.smallStraightBonus]);
 if(!forecasts.has(key)){
  if(forecasts.size>=64)forecasts.clear();
  forecasts.set(key,expected(samples(rankDeck(p.faction),n),p,cfg));
 }
 return {...forecasts.get(key)};
}
export function commandAssessment(s,i=1){
 const p=s.players[i],q=s.players[1-i],handSize=s.cfg.hand??5;
 const retained=p.hand.map(r=>p.faction===CRYSTALLINE?grow(r):r);
 const pool=(p.deck.length?p.deck:p.discard).slice().sort((a,b)=>a-b);
 const mine=expected(samples(pool,handSize-retained.length,retained),p,s.cfg);
 const enemy=publicForecast(q,handSize,s.cfg);
 const reserve=reactionReserve(s,i);
 const options=universalShop(s,i).filter(a=>a.available&&legal(s,i,a.id)&&p.cp-a.cost>=reserve);
 const normal=mine.high-enemy.high,warp=enemy.low-mine.low;
 const scores=[];
 for(const a of options){
  if(a.id==='warp-world'){
   // Pay six only for a meaningful likely advantage, not merely a low card.
   if(warp>=2.5&&warp-normal>=3)scores.push({id:a.id,utility:warp+Math.max(0,-normal)*0.35-a.cost*0.35});
  }else if(a.id==='boomerang'){
   // Duplicate units make removal-and-replacement far less effective.
   const gain=enemy.bounce*(q.faction===ALIEN?0.4:q.faction===CRYSTALLINE?0.65:1);
   if(gain>=2.5)scores.push({id:a.id,utility:gain-a.cost*0.35});
  }else if(a.id==='shield-breaker'){
   const gain=enemy.high/6;
   if(p.faction===CRYSTALLINE&&gain>=3)scores.push({id:a.id,utility:gain-a.cost*0.35});
  }
 }
 return {reserve,mine,enemy,normal,warp,choice:scores.sort((a,b)=>b.utility-a.utility)[0]?.id??null};
}
export function chooseSoloUniversal(s,i=1){
 const pending=s.universalPending;
 if(!pending||pending.side!==i)return false;
 const own=s.players[i],foe=s.players[1-i],warp=warpActive(s.players),sign=warp?-1:1;
 // Estimate contribution, including faction synergy and temporary effective values.
 const before=breakdown(foe,own,s.cfg).total;
 const replacement=expected(samples(rankDeck(foe.faction),Math.min(5,foe.hand.length)),foe).high/Math.max(1,Math.min(3,foe.hand.length));
 const delta=x=>{
  const copy={...foe,played:foe.played.filter((_,k)=>k!==x.slot),fieldValues:foe.played.map((r,k)=>deployedValue(foe,r,k)).filter((_,k)=>k!==x.slot),universalHalf:[]};
  return before-breakdown(copy,own,s.cfg).total;
 };
 const potential=x=>pending.kind==='boomerang'?sign*(delta(x)-replacement):sign*deployedValue(foe,x.rank,x.slot);
 const enemy=pending.enemySlots.slice().sort((a,b)=>potential(b)-potential(a)||a.slot-b.slot)[0];
 const source=pending.slots?.slice().sort((a,b)=>sign*(deployedValue(own,a.rank,a.slot)-deployedValue(own,b.rank,b.slot))||a.slot-b.slot)[0];
 return !!enemy&&chooseUniversal(s,i,source?.slot??null,enemy.slot);
}
