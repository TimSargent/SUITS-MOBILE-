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
 return {id,version:s.trace.version,mode:s.cfg.life===15?mode:'practice',difficulty,
   factions:s.players.map(p=>p.faction),tier:s.players.map(p=>p.faction==='Alien Collective'?p.alienTier:null),
   startingHp:s.cfg.life,winner:s.winner,rounds:s.log,events:s.trace.events,
   durationMs:Math.max(0,Date.now()-s.trace.startedAt),medalIds:s.trace.medalIds||[]};
}
