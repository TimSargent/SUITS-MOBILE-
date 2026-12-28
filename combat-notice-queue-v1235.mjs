// Presentation-only scheduler. No game actions, timers, scores or clocks are changed.
export const CLARITY_REVEAL_MS=1600;
export const CLARITY_READ_MS=1100;
export function createCombatNoticeQueue({change=()=>{},now=()=>Date.now(),schedule=setTimeout,cancel=clearTimeout,motion=()=>true}={}){
 let scope=null,active=null,pending=[],timer=null,readyAt=0,blocked=false;
 const stop=()=>{if(timer!==null)cancel(timer);timer=null};
 const duration=()=> (motion()?CLARITY_REVEAL_MS:0)+Math.max(CLARITY_READ_MS,Math.min(2600,((active?.detail??'').split(/\s+/).filter(Boolean).length)*95));
 function activate(next){
  stop();active=next??null;readyAt=active?now()+duration():0;change(active,!!active);pump();
 }
 function pump(){
  stop();if(blocked||!pending.length)return;
  const wait=active?Math.max(0,readyAt-now()):0;
  if(wait>0){timer=schedule(()=>{timer=null;pump()},wait);return}
  activate(pending.shift());
 }
 function reset(next){if(scope===next)return false;stop();scope=next;active=null;pending=[];readyAt=0;blocked=false;change(null,false);return true}
 function enqueue(item){
  if(!item?.key||active?.key===item.key||pending.some(x=>x.key===item.key))return;
  // Coalesce only unread increments of the same faction, never CP outcomes.
  if(item.coalesce){const i=pending.findIndex(x=>x.coalesce===item.coalesce);if(i>=0)pending[i]=item;else pending.push(item)}
  else pending.push(item);
  pump();
 }
 function inspect(item){
  // Explicit taps get immediate control; an interrupted unread automatic
  // notice returns to the queue so a player can still see it.
  if(active?.key===item?.key){dismiss();return}
  if(active&&!active.manual&&now()<readyAt&&!pending.some(x=>x.key===active.key))pending.unshift(active);
  activate(item?{...item,manual:true}:null);
 }
 function dismiss(){activate(null)}
 function block(value){
  value=!!value;if(value===blocked)return;blocked=value;stop();
  if(!blocked){if(active){readyAt=now()+duration();change(active,true)}pump()}
 }
 function clear(){reset(null);stop()}
 return {reset,enqueue,inspect,dismiss,block,clear,get active(){return active},get pending(){return [...pending]},get blocked(){return blocked},get scope(){return scope}};
}
