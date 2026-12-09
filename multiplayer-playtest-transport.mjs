// Private test transport for the real multiplayer client. Never sends public match actions.
const BOT='stratos-test-opponent',YOU='private-test-player';
export function createPlaytestTransport(real,{enemy=()=> 'Diamonds',mode=()=> 'bot'}={}){
 let current=null;
 async function request(action,extra={}){
  const d=await real.multiplayer({action,playerView:true,...extra});
  current=d.match??null;return {match:current};
 }
 async function get(){return request('lab-get');}
 async function tick(id){await get();if(!current?.playerPlaytest||current.id!==id)throw Error('Test match changed; return to lobby.');if(current.status==='active')return request('lab-tick',{id:current.id,version:current.version});return {match:current};}
 return {async multiplayer(p){
  if(p.action==='lobby'){await get();return {uid:YOU,skill:null,online:[{id:YOU,name:'You'},{id:BOT,name:'STRATOS',skill:null,busy:false}],matches:current?.playerPlaytest?[current]:[]};}
  if(p.action==='challenge'){
   if(p.target!==BOT||p.ranked)throw Error('Only private Social Warfare tests are supported.');
   return request('lab-start',{faction:p.faction,enemy:enemy(),mode:mode(),cp:0,round:1,ownedOnly:true});
  }
  if(p.action==='get'||p.action==='check-in')return tick(p.id);
  if(p.action==='forfeit')return request('lab-forfeit',{id:p.id,version:p.version});
  if(['play','swap2','shop','prepare','ready','resolve-proceed'].includes(p.action))return request('lab-act',{id:p.id,version:p.version,side:0,move:{action:p.action,rank:p.rank,other:p.other,ability:p.ability,round:p.round}});
  throw Error('Action not available in private playtest.');
 }};
}
