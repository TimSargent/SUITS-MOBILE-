// Freeze the Career AI's purchasable arsenal at match creation. CP is a strength proxy.
export function adaptiveArsenal({mode,difficulty,playerItems,opponentItems}){
 const unique=items=>[...new Map(items.map(x=>[x.id,x])).values()].sort((a,b)=>a.cost-b.cost||a.id.localeCompare(b.id));
 const own=unique(playerItems),pool=unique(opponentItems);
 if(mode!=='career')return pool.map(x=>x.id);
 const n=own.length,limit=Math.min(pool.length,difficulty==='recruit'?Math.ceil(n/2):difficulty==='overpowered'?n+1:n);
 if(!limit)return [];
 if(difficulty==='recruit')return pool.slice(0,limit).map(x=>x.id);
 // Match the player's CP cost tiers where possible; Carty's extra slot is the cheapest remaining option.
 const remaining=[...pool],chosen=[];
 for(const item of own.slice(0,limit)){
  const best=remaining.reduce((b,x,i)=>b<0||Math.abs(x.cost-item.cost)<Math.abs(remaining[b].cost-item.cost)?i:b,-1);
  if(best<0)break;chosen.push(remaining.splice(best,1)[0]);
 }
 while(chosen.length<limit&&remaining.length)chosen.push(remaining.shift());
 return chosen.map(x=>x.id);
}
export function abilityAllowed(s,i,id){const list=s?.cfg?.abilityAccess?.[i];return !Array.isArray(list)||list.includes(id)}
export function availableItems(s,i,items){return items.filter(x=>abilityAllowed(s,i,x.id))}
export function passiveAccess({mode,secondChance,sabotage}){const all=mode==='competitive';return {secondChance:[all||secondChance,all||secondChance],systemsSabotage:[all||sabotage,all||sabotage]}}
