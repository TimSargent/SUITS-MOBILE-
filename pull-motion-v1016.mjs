const MAX_PROGRESS=1.3;
const RETURN_MS=240;

export function pullOffset(progress){
 const p=Math.max(0,Math.min(MAX_PROGRESS,Number(progress)||0));
 // Diminishing travel as the main menu is pulled farther away.
 return Math.round(104*p/(1+0.65*p));
}

export function createPullMotion(surface,{
 reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches,
 schedule=setTimeout,cancel=clearTimeout,
}={}){
 let returnTimer;
 function clear(){
  delete surface.dataset.pullMotion;
  surface.style.removeProperty('--pull-motion-y');
 }
 function cancelReturn(){
  if(returnTimer===undefined)return;
  cancel(returnTimer);
  returnTimer=undefined;
 }
 return function setProgress(progress){
  if(reducedMotion()){
   cancelReturn();
   clear();
   return;
  }
  if(progress>0){
   cancelReturn();
   surface.dataset.pullMotion='tracking';
   surface.style.setProperty('--pull-motion-y',pullOffset(progress)+'px');
  }else if(surface.dataset.pullMotion==='tracking'){
   surface.dataset.pullMotion='returning';
   surface.style.setProperty('--pull-motion-y','0px');
   returnTimer=schedule(()=>{
    returnTimer=undefined;
    clear();
   },RETURN_MS+45);
  }
 };
}
