// Keep one acknowledged checkpoint per match, not a stream of player actions.
export function installSoloAttempts({storage,owner,send,win=window}){
 let current=null;
 const queues=new Map(),running=new Set();
 const key=uid=>'suits.attempts.v1.'+uid;
 function get(uid){
  if(!queues.has(uid)){
   let entries=[];
   try{const parsed=JSON.parse(storage?.getItem(key(uid))||'[]');if(Array.isArray(parsed))entries=parsed;}catch{}
   queues.set(uid,entries);
  }
  return queues.get(uid);
 }
 function put(uid,items){
  const rows=items.slice(-25);
  queues.set(uid,rows);
  try{if(rows.length)storage?.setItem(key(uid),JSON.stringify(rows));else storage?.removeItem(key(uid));}catch{}
 }
 async function flush(){
  const uid=owner();
  if(!uid||running.has(uid))return;
  running.add(uid);
  try{
   while(owner()===uid&&get(uid).length){
    const entry=get(uid)[0];
    if(Date.now()-Date.parse(entry.started)>29*86400000){put(uid,get(uid).filter(x=>x!==entry));continue;}
    let result;
    try{result=await send(entry);}catch(e){if(e?.status!==400)throw e;put(uid,get(uid).filter(x=>x!==entry));continue;}
    if(result?.saved!==true)break;
    put(uid,get(uid).filter(x=>x!==entry));
   }
  }catch{/* Retry on the next checkpoint, reconnect or sign-in. */}
  finally{running.delete(uid);}
 }
 function write(state){
  if(!state?.uid||owner()!==state.uid)return;
  const {uid,...entry}=state;
  put(uid,[...get(uid).filter(x=>x.match!==entry.match),entry]);
  void flush();
 }
 function start(match,mode,build){
  const uid=owner();
  if(!uid)return;
  current={uid,action:'recordSoloAttempt',match,mode,build,started:new Date().toISOString(),stage:0,left:false};
  write(current);
 }
 function checkpoint(stage,left=false){
  if(!current||current.uid!==owner()||current.stage>=3||current.left)return;
  if(stage<=current.stage&&!left)return;
  current={...current,stage:Math.max(stage,current.stage),left};
  write(current);
 }
 function reset(){current=null;void flush();}
 win.addEventListener('online',()=>void flush());win.addEventListener('pageshow',()=>void flush());
 return {start,checkpoint,flush,reset};
}
