import {play,next,ready,canDeployRank,deployedValue} from './engine.mjs';
import {trace} from './match-replay-v1075.mjs';

export const LIMITS=Object.freeze({command:30,prepare:20,combat:60,resolve:12});
const stageFor=s=>({shop:'command',prepare:'prepare',play:'combat',end:'end'})[s.phase];
function setStage(s,stage,now){
 s.clock.stage=stage;
 s.clock.deadline=LIMITS[stage]?new Date(now+LIMITS[stage]*1000).toISOString():null;
}
export function startClock(s,now,{resolveProceed=false}={}){s.clock={stage:'combat',deadline:null,misses:[0,0],...(resolveProceed?{resolveProceed:true}:{})};setStage(s,stageFor(s),now);}
function enterPhase(s,now){if(s.clock.resolveProceed&&s.result?.round===s.round&&!s.endReason&&['shop','end'].includes(s.phase)){s.clock.proceeded=[false,false];setStage(s,'resolve',now);}else setStage(s,stageFor(s),now);}
function finishResolve(s,now){delete s.clock.proceeded;setStage(s,stageFor(s),now);}
export function proceedResolve(s,side,round,now){if(s.clock?.stage!=='resolve'||!s.clock.resolveProceed||s.result?.round!==round||![0,1].includes(side)||due(s,now)||s.clock.proceeded?.[side])return false;s.clock.proceeded[side]=true;trace(s,'resolve-proceed',side,{round});if(s.clock.proceeded.every(Boolean))finishResolve(s,now);return true;}
export function due(s,now){return !!s.clock?.deadline&&Date.parse(s.clock.deadline)<=now;}
export function clockStatus(s){return s.phase==='end'&&s.clock?.stage!=='resolve'?'finished':'active';}
export function afterAction(s,oldPhase,action,side,now){
 if(!s.clock)return;
 s.clock.misses[side]=0;
 if(s.clock.notice?.side===side)delete s.clock.notice;
 if(oldPhase!==s.phase)enterPhase(s,now);
}
export function advanceClock(s,now,rng=Math.random){
 if(!due(s,now))return false;
 const c=s.clock,stage=c.stage;
 if(stage==='resolve'){finishResolve(s,now);return true;}
 const sides=stage==='combat'?[s.turn]:stage==='command'?[0,1].filter(i=>!s.choices[i]):stage==='prepare'?[0,1].filter(i=>!s.prepared[i]):[];
 if(!sides.length)throw new Error('Invalid timed phase');
 for(const i of sides){c.misses[i]++;trace(s,'timeout',i,{stage,count:c.misses[i]});}
 const forfeits=sides.filter(i=>c.misses[i]>=3);
 if(forfeits.length){
  s.phase='end';s.winner=forfeits.length===2?-1:1-forfeits[0];s.endReason='inactivity';
  c.notice={side:forfeits[0],count:3,stage};trace(s,'match-end');setStage(s,'end',now);return true;
 }
 c.notice={side:sides[0],count:c.misses[sides[0]],stage};
 if(stage==='combat'){
  // Charge only the player whose turn blocked the shared deadline.
  for(let n=0;s.phase==='play'&&n<32;n++){
   const i=s.turn,p=s.players[i],rank=p.hand.filter(r=>canDeployRank(p,r)).sort((a,b)=>deployedValue(p,a)-deployedValue(p,b)||a-b)[0];
   if(!Number.isInteger(rank)||!play(s,i,rank,rng))throw new Error('No legal automatic deployment');
  }
  if(s.phase==='play')throw new Error('Automatic engagement did not resolve');
  if(s.phase==='shop')s.choices=[false,false];
  enterPhase(s,now);
 }else if(stage==='command'){
  for(const i of sides){s.choices[i]=true;trace(s,'save-cp',i,{round:s.round+1});}
  if(s.choices.every(Boolean)){next(s,rng);s.prepared=[false,false];}
  setStage(s,stageFor(s),now);
 }else{
  for(const i of sides){s.prepared[i]=true;trace(s,'ready',i);}
  if(s.prepared.every(Boolean)){ready(s,rng);if(s.phase==='shop')s.choices=[false,false];}
  enterPhase(s,now);
 }
 return true;
}
