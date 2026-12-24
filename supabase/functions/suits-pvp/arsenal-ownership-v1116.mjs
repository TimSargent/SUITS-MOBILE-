import {abilityUnlocked,xpMilestone} from './faction-progression-v1221.mjs';
// Account arsenal policy. Match ownership is frozen at acceptance, not supplied by action payloads.
export const XP_PRICES=Object.freeze([500,1000,2000,4000,7500,2000]);
const aliases=Object.freeze({countermeasure:'resource',assassin:'ascend',resource:'countermeasure',ascend:'assassin'});
export function ownsAbility(profile,faction,id){
 const canonical=faction==='Afton Down'?(id==='full-offensive'?'afton-straight-4':aliases[id]==='countermeasure'||aliases[id]==='assassin'?aliases[id]:id):id;
 return xpMilestone(faction,canonical)!==null&&abilityUnlocked(profile,faction,canonical);
}
export function ownedCatalog(profile,faction,catalog){return catalog.filter(x=>ownsAbility(profile,faction,x.id));}
export function matchAllows(s,i,id){const ids=s?.arsenalAccess?.[i];return !Array.isArray(ids)||ids.includes(id);}
export function markCatalog(s,i,catalog){return catalog.map(x=>({...x,owned:matchAllows(s,i,x.id)}));}
