// Solo support. Human AIs plan against visible cards without sampling the wrong deck.
import {ALIEN,DRONE,factions,breakdown,botCard,deploymentLimit,value} from './engine-v1042.mjs';

export function soloRandomPool(faction){
 return [...factions,ALIEN].filter(f=>f!==faction);
}

export function humanCardAgainstAlien(s,i,style){
 if(style==='recruit')return botCard(s,i);
 const p=s.players[i],o=s.players[1-i];
 const needed=Math.min(p.hand.length,Math.max(0,deploymentLimit(p)-p.played.length));
 const reserve=s.round<s.cfg.rounds?({veteran:.09,commander:.18,legendary:.24,overpowered:.24}[style]??.09):0;
 let best=-Infinity,choice=p.hand[0];
 function search(cards,hand,lead){
  if(cards.length===p.played.length+needed){
   const own={...p,played:cards};
   // Keep deployment triggers earned before an Infiltration swap, if any.
   const known=o.played;
   const slots=Math.max(0,deploymentLimit(o)-known.length);
   const forecast={...o,played:[...known,...Array(Math.min(slots,o.hand.length)).fill(DRONE)]};
   const score=breakdown(own,forecast,s.cfg).total-
     (known.length?breakdown(forecast,own,s.cfg).total:0)+
     hand.reduce((n,r)=>n+value(r),0)*reserve;
   if(score>best){best=score;choice=lead}
   return;
  }
  for(const [j,r] of hand.entries()){
   search([...cards,r],hand.filter((_,k)=>k!==j),lead??r);
  }
 }
 if(needed)search(p.played,p.hand,undefined);
 return choice;
}
