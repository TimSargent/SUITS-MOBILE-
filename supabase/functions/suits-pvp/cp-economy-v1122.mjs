// Match-scoped CP economy. Unversioned saved states retain original prices.
export const CP_ECONOMY='1122';
export const CP_PRICES=Object.freeze({"retreat":2,"shield":3,"recall":4,"elite":7,"iron":11,"mutation":2,"growth":3,"overgrowth":4,"predatory":8,"apex":12,"regen":2,"countermeasure":3,"harmony":4,"restore":8,"assassin":11,"infiltration":7,"surveil":1,"analysis":3,"overclock":4,"advanced":7,"singularity":12,"systems-sabotage":2,"full-offensive":8,"swarm-ascendancy":4});
export function cpPrice(cfg,id,legacy){return cfg?.cpEconomy===CP_ECONOMY?(CP_PRICES[id]??legacy):legacy;}
export function pricedAbility(item,cfg){if(!item)return item;const cost=cpPrice(cfg,item.id,item.cost);return {...item,cost,desc:item.id==='full-offensive'?item.desc.replace(/spend \d+ CP/i,'spend '+cost+' CP'):item.desc};}
export function pricedCatalog(items,cfg){return items.map(x=>pricedAbility(x,cfg));}
