// Plan using visible cards and hand sizes, not an opponent's hidden ranks.
import {ALIEN,DRONE,factions,breakdown,botCard,deploymentLimit,value} from './engine-v1043.mjs';
import {PREDATOR} from './predator-v1043.mjs';

// Keep Predator opt-in for the first balance playtest.
export function soloRandomPool(faction){
 return [...factions,ALIEN].filter(f=>f!==faction);
}

export function cardAgainstAsymmetricDeck(s,i,style){
 const p=s.players[i],o=s.players[1-i];
 if(style==='recruit')return botCard(s,i);
 const needed=Math.min(p.hand.length,Math.max(0,deploymentLimit(p)-p.played.length));
 const count=Math.min(o.hand.length,Math.max(0,deploymentLimit(o)-o.played.length));
 const typical=o.faction===ALIEN?DRONE:o.faction===PREDATOR?213:8;
 const projected=[...o.played,...Array(count).fill(typical)];
 const shields={shield:3,iron:10,ascend:4};
 const reserve=s.round<s.cfg.rounds?({veteran:.09,commander:.18,legendary:.24,overpowered:.24}[style]??.09):0;
 let best=-Infinity,choice=p.hand[0];
 function search(cards,hand,lead){
  if(cards.length===p.played.length+needed){
   const own={...p,played:cards},forecast={...o,played:projected};
   const margin=breakdown(own,forecast,s.cfg).total-breakdown(forecast,own,s.cfg).total;
   const damage=Math.max(0,margin-(shields[o.ability]??0));
   const incoming=Math.max(0,-margin-(shields[p.ability]??0));
   const score=damage-incoming+(o.played.length&&damage>=o.life?40:0)-
    (o.played.length&&incoming>=p.life?40:0)+hand.reduce((n,r)=>n+value(r),0)*reserve;
   if(score>best){best=score;choice=lead}
   return;
  }
  const used=new Set();
  for(const [j,r] of hand.entries()){
   if(used.has(r))continue;
   used.add(r);
   search([...cards,r],hand.filter((_,k)=>k!==j),lead??r);
  }
 }
 if(needed)search(p.played,p.hand,undefined);
 return choice;
}
