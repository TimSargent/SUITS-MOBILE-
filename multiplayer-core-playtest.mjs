// Private shared-engine transport; no public challenge or match writes.
const BOT='stratos-test-opponent',YOU='private-test-player';
export function createCorePlaytestTransport(real,{enemy=()=> 'Diamonds',mode=()=> 'bot'}={}){
 let tail=Promise.resolve();
 function run(p){const result=tail.then(()=>request(p));tail=result.catch(()=>{});return result;}
 async function request(p){
  const call=(action,extra={})=>real.multiplayer({action,...extra});
  if(p.action==='lobby'){const d=await call('core-lab-get');return {uid:YOU,skill:null,online:[{id:YOU,name:'You'},{id:BOT,name:'STRATOS',skill:null,busy:false}],matches:d.match?.corePilot?[d.match]:[]};}
  if(p.action==='challenge'){if(p.target!==BOT||p.ranked)throw Error('Private Social Warfare only');return call('core-lab-start',{faction:p.faction,enemy:enemy(),mode:mode()});}
  if(p.action==='get'||p.action==='check-in'){const d=await call('core-lab-get');if(d.match?.id!==p.id)throw Error('Playtest changed; return to lobby.');return d;}
  if(p.action==='forfeit')return call('core-lab-forfeit',{id:p.id,version:p.version});
  if(['play','swap2','shop','prepare','ready','resolve-proceed','recon','second-chance','sabotage-discard','full-offensive','all-in'].includes(p.action)){const {id,version,...move}=p;return call('core-lab-act',{id,version,move});}
  throw Error('Action unavailable in shared-engine playtest.');
 }
 return {multiplayer:run};
}
