import {factions, value, bonus, shuffle} from './suits-core.mjs';
import {resolveTableRound, lockTableTarget, denseFogCap, DENSE_FOG_DEFAULT} from './tables-rules.mjs';

export const TABLE_ENGINE_VERSION='tables-1';
export const TABLE_TIMERS=Object.freeze({target:15000,card:15000,reveal:4000});
const rankDeck=()=>Array.from({length:13},(_,i)=>i+2);
const copy=x=>JSON.parse(JSON.stringify(x));
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const clock=now=>check(Number.isSafeInteger(now)&&now>=0,'Invalid server clock');
const activePlayers=s=>s.players.filter(p=>!p.eliminated);
const player=(s,id)=>s.players.find(p=>p.id===id);
const cardsLeft=p=>p.hand.length+p.deck.length;
const refill=p=>{while(p.hand.length<5&&p.deck.length)p.hand.push(p.deck.pop())};
const score=(p,target)=>p.played.reduce((sum,r)=>sum+value(r),0)+bonus(p.faction,p.played,target.played,{aftonStraight:true});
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
}
export function startTableMatch(seats,{startingHp=15,fog=DENSE_FOG_DEFAULT,now,rng}={}){
 clock(now);check(typeof rng==='function','Server RNG required');denseFogCap(1,startingHp,fog);
 check(Array.isArray(seats)&&seats.length>=2&&seats.length<=5,'2–5 players required');
 check(seats.every(p=>typeof p.id==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(p.id)&&!Object.hasOwn(Object.prototype,p.id)&&factions.includes(p.faction)),'Invalid seat or unsupported faction');
 check(new Set(seats.map(p=>p.id)).size===seats.length,'Duplicate seat');
 const players=seats.map(({id,faction})=>{const p={id,faction,life:startingHp,hand:[],deck:shuffle(rankDeck(),()=>randomIndex(rng,4294967296)/4294967296),played:[],spent:[],eliminated:false,eliminationReason:null};refill(p);return p});
 const s={engineVersion:TABLE_ENGINE_VERSION,version:0,round:1,startingHp,fog:{...fog},players,leader:players[randomIndex(rng,players.length)].id,history:[],winner:null,draw:false,updatedAt:now};
 beginTargeting(s,now);return s;
}
function enterCombat(s,now){s.turn=s.leader;s.deadline=now+TABLE_TIMERS.card}
function resolveEngagement(s,now){
 const players=s.players.map(p=>({...p,attackTarget:s.targets[p.id],cardsLeft:cardsLeft(p)}));
 const out=resolveTableRound(players,score,()=>3,{round:s.round,startingHp:s.startingHp,fog:s.fog});
 // Only copy safe settlement fields back; targets and private deck state never enter public results.
 s.players.forEach((p,i)=>{p.life=out.players[i].life;p.eliminated=out.players[i].eliminated;p.eliminationReason=out.players[i].eliminationReason});
 const result={round:s.round,attacks:out.attacks,scores:out.scores,rawDamage:out.rawDamage,damage:out.damage,fog:out.fog,players:s.players.map(p=>({id:p.id,life:p.life,eliminated:p.eliminated,eliminationReason:p.eliminationReason,cards:[...p.played],cardsLeft:cardsLeft(p)})),finished:out.finished,winner:out.winner,draw:out.draw};
 s.result=result;s.history.push(copy(result));s.phase='reveal';s.turn=null;s.deadline=now+TABLE_TIMERS.reveal;
 s.winner=out.winner;s.draw=out.draw;
}
function deploy(s,id,rank,now){
 check(s.phase==='combat'&&s.turn===id,'Not your deployment turn');
 const p=player(s,id);check(p&&!p.eliminated&&p.played.length<3&&Number.isInteger(rank)&&p.hand.includes(rank),'Card unavailable');
 p.hand.splice(p.hand.indexOf(rank),1);p.played.push(rank);
 if(activePlayers(s).every(q=>q.played.length===3)){resolveEngagement(s,now);return}
 const next=nextSeat(s,seatIndex(s,id),q=>!q.eliminated&&q.played.length<3);
 check(next,'No eligible deployment seat');s.turn=next.id;s.deadline=now+TABLE_TIMERS.card;
}
function commit(s,now){s.version++;s.updatedAt=now;return s}
export function applyTableAction(state,actor,action,now){
 clock(now);check(state.engineVersion===TABLE_ENGINE_VERSION,'Unsupported match version');
 check(action&&action.version===state.version,'Stale action: refresh match');
 check(now>=state.updatedAt,'Stale server clock');check(state.deadline!==null&&now<state.deadline,'Phase deadline passed');
 const p=player(state,actor);check(p&&!p.eliminated,'Not an active combatant');
 const s=copy(state);
 if(action.type==='target'){
  const locked=lockTableTarget(s,actor,action.target);
  s.targets=locked.targets;s.phase=locked.phase;
  if(s.phase==='combat')enterCombat(s,now);
 }else if(action.type==='play'){deploy(s,actor,action.rank,now)}
 else throw Error('Unsupported match action');
 return commit(s,now);
}
// Server-only tick. Persist with a compare-and-swap on the old version.
// Target timeouts select a legal opponent; deployment timeouts use the lowest-valued legal card.
export function advanceTableClock(state,now,rng){
 clock(now);check(state.engineVersion===TABLE_ENGINE_VERSION,'Unsupported match version');
 check(now>=state.updatedAt,'Stale server clock');
 if(state.deadline===null||now<state.deadline)return state;
 const s=copy(state);
 if(s.phase==='targeting'){
  check(typeof rng==='function','Server RNG required');
  for(const id of s.active){
   if(Object.hasOwn(s.targets,id))continue;
   const choices=s.active.filter(x=>x!==id);
   s.targets[id]=choices[randomIndex(rng,choices.length)];
  }
  s.phase='combat';enterCombat(s,now);
 }else if(s.phase==='combat'){
  const p=player(s,s.turn);check(p&&p.hand.length,'No timeout card available');
  const rank=[...p.hand].sort((a,b)=>value(a)-value(b)||a-b)[0];deploy(s,p.id,rank,now);
 }else if(s.phase==='reveal'){
  if(s.result.finished){s.phase='finished';s.deadline=null}
  else {
   const next=nextSeat(s,seatIndex(s,s.leader),p=>!p.eliminated);
   s.leader=next.id;s.round++;
   for(const p of s.players){p.spent.push(...p.played);p.played=[];if(!p.eliminated)refill(p)}
   beginTargeting(s,now);
  }
 }else throw Error('Invalid phase');
 return commit(s,now);
}
// Only this projection may be sent to a client. Never expose the raw state.
export function tableMatchView(s,viewer){
 const own=player(s,viewer);check(own,'Not seated at this match');
 const revealed=s.phase==='reveal'||s.phase==='finished';
 return {engineVersion:s.engineVersion,version:s.version,round:s.round,startingHp:s.startingHp,phase:s.phase,leader:s.leader,turn:s.turn,deadline:s.deadline,
 fog:{active:s.round===1,cap:denseFogCap(s.round,s.startingHp,s.fog)},
 players:s.players.map(p=>({id:p.id,faction:p.faction,life:p.life,cardsLeft:cardsLeft(p),played:[...p.played],eliminated:p.eliminated,eliminationReason:p.eliminationReason,targetLocked:Object.hasOwn(s.targets,p.id)})),
 ownHand:own.eliminated?[]:[...own.hand],ownTarget:s.targets[viewer]??null,
 ...(revealed?{targets:{...s.targets},result:copy(s.result)}:{}),
 history:copy(s.history),winner:s.winner,draw:s.draw};
}
