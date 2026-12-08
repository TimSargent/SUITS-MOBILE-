export const PHASE_SECONDS=Object.freeze({command:30,prepare:20,combat:60,resolve:12});
export function createPhaseClock(now=()=>Date.now()){
 let key=null,stage=null,deadline=0,misses=0;
 return {
  sync(next,nextStage){if(next!==key){key=next;stage=nextStage;deadline=next&&PHASE_SECONDS[stage]?now()+PHASE_SECONDS[stage]*1000:0;}return deadline;},
  clear(){key=null;stage=null;deadline=0;misses=0;},
  active(){return !!deadline;},
  seconds(){return deadline?Math.max(0,Math.ceil((deadline-now())/1000)):0;},
  expired(){return !!deadline&&now()>=deadline;},
  consume(){key=null;deadline=0;return ++misses;},
  activity(){misses=0;},
  misses(){return misses;},
  stage(){return stage;},
  level(){const n=this.seconds();return n<=5?'red':n<=10?'amber':'normal';}
 };
}
export function lowestLegal(hand,legal,value){return hand.filter(legal).sort((a,b)=>value(a)-value(b)||a-b)[0];}

export function formatCountdown(seconds){const n=Math.max(0,Math.ceil(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
