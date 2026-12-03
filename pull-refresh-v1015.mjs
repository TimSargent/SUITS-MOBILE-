// Custom pull-to-refresh. The caller decides which screen can start it.
export function installPullRefresh({surface,canStart,canContinue=canStart,onProgress,onRefresh,threshold=96}){
 let start=null;
 function reset(){
  if(start?.pulling)onProgress(0,false);
  start=null;
 }
 function touchstart(event){
  if(event.touches.length!==1){reset();return}
  if(!canStart(event))return;
  const point=event.touches[0];
  start={id:point.identifier,x:point.clientX,y:point.clientY,pulling:false,armed:false};
 }
 function touchmove(event){
  if(!start)return;
  const point=event.touches[0];
  if(event.touches.length!==1||point.identifier!==start.id||!canContinue(event)){reset();return}
  const dx=point.clientX-start.x,dy=point.clientY-start.y;
  if(!start.pulling){
   if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
   // Leave sideways gestures and ordinary upward scrolling alone.
   if(dy<=0||dy<Math.abs(dx)*1.2){reset();return}
  }
  // If the browser already owns the gesture, don't also reload the app.
  if(!event.cancelable){reset();return}
  event.preventDefault();
  start.pulling=true;
  const distance=Math.max(0,dy);
  start.armed=distance>=threshold;
  onProgress(Math.min(1.3,distance/threshold),start.armed);
 }
 function touchend(event){
  if(!start)return;
  if(event.touches.length||!Array.from(event.changedTouches).some(point=>point.identifier===start.id)){reset();return}
  const trigger=start.armed&&canContinue(event);
  reset();
  if(trigger)onRefresh();
 }
 surface.addEventListener('touchstart',touchstart,{passive:true});
 surface.addEventListener('touchmove',touchmove,{passive:false});
 surface.addEventListener('touchend',touchend,{passive:true});
 surface.addEventListener('touchcancel',reset,{passive:true});
}
