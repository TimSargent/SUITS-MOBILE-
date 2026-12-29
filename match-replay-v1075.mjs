// Replay only records observed actions. Never save a hand, deck order, chat or auth data.
export function beginTrace(s,version){
 s.trace={schema:1,version,startedAt:Date.now(),events:[]};
 trace(s,'match-start',s.leader);
}
export function trace(s,kind,side,extras={}){
 if(!s.trace)return;
 if(s.trace.events.length>=160){if(kind!=='match-end')return;s.trace.events.pop();}
 const p=s.players;
 s.trace.events.push({ms:Math.max(0,Date.now()-s.trace.startedAt),round:extras.round??s.round,phase:s.phase,kind,
   ...(side===0||side===1?{side}:{}),
   ...(Number.isInteger(extras.rank)?{rank:extras.rank}:{}),
   ...(extras.ability?{ability:extras.ability}:{}),
   ...(Number.isInteger(extras.cost)?{cost:extras.cost}:{}),
   ...(Number.isInteger(extras.slot)?{slot:extras.slot}:{}),
   ...(Number.isInteger(extras.otherRank)?{otherRank:extras.otherRank}:{}),
   cp:p.map(x=>x.cp),hp:p.map(x=>x.life),handCount:p.map(x=>x.hand.length),
   deckCount:p.map(x=>x.deck.length),discardCount:p.map(x=>x.discard.length)
 });
}
export function soloReceipt(s,id,mode,difficulty){
 return {id,version:s.trace.version,...(s.cfg.physicalIdentity===1?{physicalIdentity:1}:{}),mode:s.cfg.life===15?mode:'practice',difficulty,
   factions:s.players.map(p=>p.faction),tier:s.players.map(p=>p.faction==='Alien Collective'?p.alienTier:null),
   startingHp:s.cfg.life,winner:s.winner,rounds:s.log,events:s.trace.events,
   durationMs:Math.max(0,Date.now()-s.trace.startedAt),medalIds:s.trace.medalIds||[]};
}

// Bounded retry across refreshes. Scope the queue to the authenticated account.
export function replayOutbox(storage,owner,send){
 const inflight=new Map();
 const key=uid=>'suits.replay.pending.v1.'+uid;
 function get(uid){try{return JSON.parse(storage.getItem(key(uid))||'[]');}catch{return [];}}
 function put(uid,items){try{if(items.length)storage.setItem(key(uid),JSON.stringify(items.slice(-10)));else storage.removeItem(key(uid));}catch{}}
 function upload(uid,receipt){
   if(!uid||owner()!==uid)return Promise.reject(Error('Sign in again to save the replay.'));
   const ticket=uid+':'+receipt.id;
   if(inflight.has(ticket))return inflight.get(ticket);
   const request=Promise.resolve().then(()=>send(uid,receipt)).then(value=>{
     put(uid,get(uid).filter(r=>r.id!==receipt.id));return value;
   }).finally(()=>inflight.delete(ticket));
   inflight.set(ticket,request);return request;
 }
 function save(receipt){
   const uid=owner();if(!uid)return Promise.reject(Error('Sign in again to save the replay.'));
   put(uid,[...get(uid).filter(r=>r.id!==receipt.id),receipt]);
   return upload(uid,receipt);
 }
 async function flush(){
   const uid=owner();if(!uid)return;
   for(const receipt of get(uid)){
     if(uid!==owner())return;
     try{await upload(uid,receipt);}catch{return;}
   }
 }
 return {save,flush};
}
