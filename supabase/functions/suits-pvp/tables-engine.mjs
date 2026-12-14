import {factions, value, bonus, shuffle, ALIEN, DRONE, DEMON, QUEEN, alienBonuses} from './suits-core.mjs';
import {CRYSTALLINE,CRYSTAL_DECK,grow} from './new-races-v1109.mjs';
import {resolveTableRound, lockTableTarget, denseFogCap, DENSE_FOG_DEFAULT} from './tables-rules.mjs';

export const TABLE_ENGINE_VERSION='tables-1';
export const TABLE_TIMERS=Object.freeze({target:15000,card:15000,reveal:4000,command:20000});
const rankDeck=()=>Array.from({length:13},(_,i)=>i+2);
export const TABLE_ARSENAL=Object.freeze({
 Diamonds:[{id:'shield',name:'Fortification',cost:3,desc:'Block 3 incoming combat damage.'},{id:'elite',name:'Elite Forces',cost:7,desc:'+5 score.'},{id:'iron',name:'Iron Fortress',cost:11,desc:'Block 10 incoming combat damage.'}],
 Verd:[{id:'growth',name:'Rapid Growth',cost:3,desc:'Draw one extra card if available.'},{id:'overgrowth',name:'Overgrowth',cost:4,desc:'Double ascending bonus.'},{id:'predatory',name:'Predatory Instinct',cost:8,desc:'+6 score.'},{id:'apex',name:'Apex Evolution',cost:12,desc:'+3 per deployed card.'}],
 'Afton Down':[{id:'regen',name:'Regeneration',cost:2,desc:'Restore 2 HP.'},{id:'harmony',name:'Collective Harmony',cost:4,desc:'Completed straights gain +3 score.'},{id:'restore',name:'Restoration',cost:8,desc:'Restore 6 HP.'}],
 Boffin:[{id:'overclock',name:'Overclock',cost:4,desc:'Select a card in hand. +4 score if deployed.'},{id:'singularity',name:'Singularity',cost:12,desc:'Double highest deployed card value.'}],
 [ALIEN]:[{id:'swarm-ascendancy',name:'Swarm Ascendancy',cost:4,desc:'Drones score 7; Demons cannot deploy. Requires 3 eligible cards.'}]
});
const alienDeck=()=>[...Array(7).fill(DRONE),...Array(5).fill(DEMON),QUEEN];
const isAlien=p=>p.faction===ALIEN;
const allowedRank=(p,r)=>p.ability!=='swarm-ascendancy'||r!==DEMON;
const cardValue=(p,r)=>value(r)+(p.ability==='swarm-ascendancy'&&r===DRONE?1:0);
const limit=p=>isAlien(p)?3+Number(p.played.includes(QUEEN))+Number(p.played.filter(x=>x===DRONE).length>=3):3;
const canDeploy=p=>!p.eliminated&&p.played.length<limit(p)&&p.hand.some(r=>allowedRank(p,r));
const commandOptions=p=>(TABLE_ARSENAL[p.faction]||[]).map(a=>({...a,available:(p.cp??0)>=a.cost&&(a.id!=='swarm-ascendancy'||p.hand.filter(r=>r!==DEMON).length>=3)}));
function beginCommand(s,now){
 s.phase='command';s.active=activePlayers(s).map(p=>p.id);s.targets={};s.turn=null;s.result=null;s.commands={};for(const p of activePlayers(s))if(p.faction===CRYSTALLINE)s.commands[p.id]=true;s.deadline=now+TABLE_TIMERS.command;if(s.active.every(id=>Object.hasOwn(s.commands,id)))beginTargeting(s,now);
}
function chooseCommand(s,id,ability,rank,now){
 check(s.phase==='command'&&s.active.includes(id)&&!Object.hasOwn(s.commands,id),'Command already locked or unavailable');
 const p=player(s,id);
 if(ability!==null){const a=commandOptions(p).find(x=>x.id===ability);check(a?.available,'Ability unavailable or insufficient CP');
  if(ability==='overclock')check(Number.isInteger(rank)&&p.hand.includes(rank),'Choose a card in your hand');
  p.cp-=a.cost;p.ability=ability;
  if(ability==='overclock')p.boostRank=rank;
  if(ability==='growth'&&p.deck.length)p.hand.push(p.deck.pop());
  if(ability==='regen'||ability==='restore')p.life=Math.min(s.startingHp,p.life+(ability==='regen'?2:6));
 }
 s.commands[id]=true;
 if(s.active.every(x=>Object.hasOwn(s.commands,x)))beginTargeting(s,now);
}
const copy=x=>JSON.parse(JSON.stringify(x));
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const clock=now=>check(Number.isSafeInteger(now)&&now>=0,'Invalid server clock');
const activePlayers=s=>s.players.filter(p=>!p.eliminated);
const player=(s,id)=>s.players.find(p=>p.id===id);
const cardsLeft=p=>p.hand.length+p.deck.length;
const refill=p=>{while(p.hand.length<5&&p.deck.length)p.hand.push(p.deck.pop())};
const score=(p,target)=>{
 const base=p.played.reduce((sum,r)=>sum+cardValue(p,r),0),f=isAlien(p)?alienBonuses(p.played,'swarm',0).total:bonus(p.faction,p.played,target.played,{aftonStraight:true});
 const extra=p.ability==='elite'?5:p.ability==='overgrowth'?f:p.ability==='predatory'?6:p.ability==='apex'?3*p.played.length:p.ability==='harmony'&&f>0?3:p.ability==='overclock'&&p.played.includes(p.boostRank)?4:p.ability==='singularity'?Math.max(...p.played.map(r=>cardValue(p,r))):0;
 return base+f+extra;
};
function nextSeat(s,from,eligible){
 for(let k=1;k<=s.players.length;k++){
  const p=s.players[(from+k)%s.players.length];if(eligible(p))return p;
 }
 return null;
}
const seatIndex=(s,id)=>s.players.findIndex(p=>p.id===id);
function randomIndex(rng,n){const x=rng();check(Number.isFinite(x)&&x>=0&&x<1,'Invalid server RNG');return Math.floor(x*n)}
function beginTargeting(s,now){
 s.phase='targeting';s.active=activePlayers(s).map(p=>p.id);s.targets={};s.turn=null;s.result=null;
 s.deadline=now+TABLE_TIMERS.target;
 if(s.careerFlow&&s.active.length===2){const [a,b]=s.active;s.targets={[a]:b,[b]:a};s.phase='combat';enterCombat(s,now)}
}
export function startTableMatch(seats,{startingHp=15,fog=DENSE_FOG_DEFAULT,now,rng,arsenal=false,careerFlow=false}={}){
 clock(now);check(typeof rng==='function','Server RNG required');denseFogCap(1,startingHp,fog);
 check(Array.isArray(seats)&&seats.length>=2&&seats.length<=5,'2–5 players required');
 check(seats.every(p=>typeof p.id==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(p.id)&&!Object.hasOwn(Object.prototype,p.id)&&(factions.includes(p.faction)||arsenal&&[ALIEN,CRYSTALLINE].includes(p.faction))),'Invalid seat or unsupported faction');
 check(new Set(seats.map(p=>p.id)).size===seats.length,'Duplicate seat');
 const players=seats.map(({id,faction})=>{const p={id,faction,life:startingHp,...(arsenal?{cp:0,ability:null}:{}),hand:[],deck:shuffle(faction===ALIEN?alienDeck():faction===CRYSTALLINE?CRYSTAL_DECK:rankDeck(),()=>randomIndex(rng,4294967296)/4294967296),played:[],spent:[],eliminated:false,eliminationReason:null};refill(p);return p});
 const s={engineVersion:TABLE_ENGINE_VERSION,version:0,round:1,startingHp,...(arsenal?{arsenal:true}:{}),...(careerFlow?{careerFlow:true}:{}),fog:{...fog},players,leader:players[randomIndex(rng,players.length)].id,history:[],winner:null,draw:false,updatedAt:now};
 beginTargeting(s,now);return s;
}
function enterCombat(s,now){s.turn=s.leader;s.deadline=now+TABLE_TIMERS.card}
function resolveEngagement(s,now){
 const players=s.players.map(p=>({...p,attackTarget:s.targets[p.id],cardsLeft:cardsLeft(p),shield:p.ability==='shield'?3:p.ability==='iron'?10:0}));
 const out=resolveTableRound(players,score,p=>p.played.length?Math.min(limit(p),Math.max(3,p.played.length)):3,{round:s.round,startingHp:s.startingHp,fog:s.fog});
 // Only copy safe settlement fields back; targets and private deck state never enter public results.
 s.players.forEach((p,i)=>{p.life=out.players[i].life;p.eliminated=out.players[i].eliminated;p.eliminationReason=out.players[i].eliminationReason;if(s.arsenal&&!p.eliminated&&p.faction!==CRYSTALLINE)p.cp+=5});
 const result={round:s.round,attacks:out.attacks,scores:out.scores,rawDamage:out.rawDamage,damage:out.damage,fog:out.fog,players:s.players.map(p=>({id:p.id,life:p.life,eliminated:p.eliminated,eliminationReason:p.eliminationReason,cards:[...p.played],ability:p.ability??null,cardsLeft:cardsLeft(p)})),finished:out.finished,winner:out.winner,draw:out.draw};
 s.result=result;s.history.push(copy(result));s.phase='reveal';s.turn=null;s.deadline=now+(s.careerFlow?6500:TABLE_TIMERS.reveal);
 s.winner=out.winner;s.draw=out.draw;
}
function deploy(s,id,rank,now){
 check(s.phase==='combat'&&s.turn===id,'Not your deployment turn');
 const p=player(s,id);check(p&&!p.eliminated&&canDeploy(p)&&Number.isInteger(rank)&&p.hand.includes(rank)&&allowedRank(p,rank),'Card unavailable');
 p.hand.splice(p.hand.indexOf(rank),1);p.played.push(rank);if(isAlien(p)&&rank===QUEEN&&p.deck.length)p.hand.push(p.deck.pop());
 if(activePlayers(s).every(q=>!canDeploy(q))){resolveEngagement(s,now);return}
 const next=nextSeat(s,seatIndex(s,id),q=>canDeploy(q));
 check(next,'No eligible deployment seat');s.turn=next.id;s.deadline=now+TABLE_TIMERS.card;
}
function commit(s,now){s.version++;s.updatedAt=now;return s}
// Rebase concurrent independent choices only within the same round and phase.
export function rebaseTableAction(state,actor,action){
 if(!action||!Number.isSafeInteger(action.version)||action.version>state.version)return null;
 if(action.version===state.version)return action;
 if(!['target','command'].includes(action.type)||action.round!==state.round||action.phase!==state.phase)return null;
 if(action.type==='target'&&(state.phase!=='targeting'||Object.hasOwn(state.targets,actor)))return null;
 if(action.type==='command'&&(state.phase!=='command'||Object.hasOwn(state.commands??{},actor)))return null;
 return {...action,version:state.version};
}
export function applyTableAction(state,actor,action,now){
 clock(now);check(state.engineVersion===TABLE_ENGINE_VERSION,'Unsupported match version');
 check(action&&action.version===state.version,'Stale action: refresh match');
 check(now>=state.updatedAt,'Stale server clock');check(state.deadline!==null&&now<state.deadline,'Phase deadline passed');
 const p=player(state,actor);check(p&&!p.eliminated,'Not an active combatant');
 const s=copy(state);
 if(action.type==='command'){check(s.arsenal,'Command unavailable');chooseCommand(s,actor,action.ability??null,action.rank,now)}else if(action.type==='target'){
  const locked=lockTableTarget(s,actor,action.target);
  s.targets=locked.targets;s.phase=locked.phase;
  if(s.phase==='combat')enterCombat(s,now);
 }else if(action.type==='play'){deploy(s,actor,action.rank,now)}
 else throw Error('Unsupported match action');
 if(typeof action.requestId==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(action.requestId)){s.receipts=(s.receipts??[]).filter(x=>x.actor!==actor||x.id!==action.requestId).slice(-39);s.receipts.push({actor,id:action.requestId})}
 return commit(s,now);
}
// Server-only tick. Persist with a compare-and-swap on the old version.
// Target timeouts select a legal opponent; deployment timeouts use the lowest-valued legal card.
export function advanceTableClock(state,now,rng){
 clock(now);check(state.engineVersion===TABLE_ENGINE_VERSION,'Unsupported match version');
 check(now>=state.updatedAt,'Stale server clock');
 if(state.deadline===null||now<state.deadline)return state;
 const s=copy(state);
 if(s.phase==='command'){
  for(const id of s.active)if(s.phase==='command'&&!Object.hasOwn(s.commands,id))chooseCommand(s,id,null,null,now);
 }else if(s.phase==='targeting'){
  check(typeof rng==='function','Server RNG required');
  for(const id of s.active){
   if(Object.hasOwn(s.targets,id))continue;
   const choices=s.active.filter(x=>x!==id);
   s.targets[id]=choices[randomIndex(rng,choices.length)];
  }
  s.phase='combat';enterCombat(s,now);
 }else if(s.phase==='combat'){
  const p=player(s,s.turn);check(p&&p.hand.length,'No timeout card available');
  const rank=p.hand.filter(r=>allowedRank(p,r)).sort((a,b)=>cardValue(p,a)-cardValue(p,b)||a-b)[0];deploy(s,p.id,rank,now);
 }else if(s.phase==='reveal'){
  if(s.result.finished){s.phase='finished';s.deadline=null}
  else {
   const next=nextSeat(s,seatIndex(s,s.leader),p=>!p.eliminated);
   s.leader=next.id;s.round++;
   for(const p of s.players){p.spent.push(...p.played);p.played=[];if(s.arsenal){p.ability=null;delete p.boostRank}if(!p.eliminated){if(p.faction===CRYSTALLINE)p.hand=p.hand.map(grow);refill(p)}}
   if(s.arsenal)beginCommand(s,now);else beginTargeting(s,now);
  }
 }else throw Error('Invalid phase');
 return commit(s,now);
}
// Only this projection may be sent to a client. Never expose the raw state.
const mappedLegal=p=>p.hand.filter(r=>allowedRank(p,r));
export function tableMatchView(s,viewer){
 const own=player(s,viewer);check(own,'Not seated at this match');
 const revealed=s.phase==='reveal'||s.phase==='finished';
 return {engineVersion:s.engineVersion,version:s.version,careerFlow:!!s.careerFlow,round:s.round,startingHp:s.startingHp,phase:s.phase,leader:s.leader,turn:s.turn,deadline:s.deadline,
 fog:{active:s.round===1,cap:denseFogCap(s.round,s.startingHp,s.fog)},
 players:s.players.map(p=>({id:p.id,faction:p.faction,life:p.life,cardsLeft:cardsLeft(p),played:[...p.played],eliminated:p.eliminated,eliminationReason:p.eliminationReason,targetLocked:Object.hasOwn(s.targets,p.id),...(s.arsenal?{cp:p.cp,commandLocked:Object.hasOwn(s.commands??{},p.id),ability:p.ability,limit:limit(p)}:{})})),
 ...(s.arsenal?{arsenal:true,ownAbilities:s.phase==='command'&&!own.eliminated&&!Object.hasOwn(s.commands,viewer)?commandOptions(own):[],ownLegal:mappedLegal(own)}:{}),
 ownHand:own.eliminated?[]:[...own.hand],ownTarget:s.targets[viewer]??null,
 ...(revealed?{targets:{...s.targets},result:copy(s.result)}:{}),
 history:copy(s.history),winner:s.winner,draw:s.draw};
}
