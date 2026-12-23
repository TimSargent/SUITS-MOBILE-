export const PHASE_SECONDS=Object.freeze({command:30,prepare:20,combat:60});
export function createPhaseClock(now=()=>Date.now()){
 let key=null,stage=null,deadline=0,misses=0,started=0,participated=false,pausedAt=null;
 return {
  sync(next,nextStage,seconds=PHASE_SECONDS[nextStage]){if(next!==key){key=next;stage=nextStage;started=now();participated=false;deadline=next&&seconds?started+seconds*1000:0;}return deadline;},
  clear(){key=null;stage=null;deadline=0;misses=0;started=0;participated=false;pausedAt=null;},
  pause(){if(pausedAt===null)pausedAt=now();},
  resume(){if(pausedAt!==null){const elapsed=now()-pausedAt;if(deadline){deadline+=elapsed;started+=elapsed;}pausedAt=null;}},
  active(){return !!deadline;},
  seconds(){return deadline?Math.max(0,Math.ceil((deadline-(pausedAt??now()))/1000)):0;},
  expired(){return !!deadline&&pausedAt===null&&now()>=deadline;},
  consume(charge=true){key=null;deadline=0;participated=false;return charge?++misses:misses;},
  activity({grace=0,cap=60}={}){misses=0;if(deadline){participated=true;if(stage==='prepare'&&grace>0)deadline=Math.max(deadline,Math.min(started+cap*1000,now()+grace*1000));}},
  participated(){return participated;},
  misses(){return misses;},
  stage(){return stage;},
  level(){const n=this.seconds();return n<=5?'red':n<=10?'amber':'normal';}
 };
}
export function lowestLegal(hand,legal,value){return hand.filter(legal).sort((a,b)=>value(a)-value(b)||a-b)[0];}

export function formatCountdown(seconds){const n=Math.max(0,Math.ceil(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}

// Keep a valid selection; only fill missing choices, never silently replace them.
export function preparationDiscards(own,enemy,selectedOwn,selectedEnemy,value){return {own:own.includes(selectedOwn)?selectedOwn:lowestLegal(own,()=>true,value),enemy:enemy.includes(selectedEnemy)?selectedEnemy:lowestLegal(enemy,()=>true,value)}}
