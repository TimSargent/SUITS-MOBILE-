// Legacy unfiltered catalog. Live solo opponents use soloArsenal at match start.
export function adaptiveArsenal({opponentItems}) {
 return [...new Map(opponentItems.map(x=>[x.id,x])).values()].sort((a,b)=>a.cost-b.cost||a.id.localeCompare(b.id)).map(x=>x.id);
}
export {abilityAllowed,availableItems} from './adaptive-arsenal-v1105.mjs';
export function passiveAccess(){return {secondChance:[true,true],systemsSabotage:[true,true]}}
