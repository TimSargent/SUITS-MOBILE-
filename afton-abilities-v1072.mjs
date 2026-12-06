export const COUNTERMEASURE=Object.freeze({id:'countermeasure',name:'Countermeasure',cost:4,desc:'Cancel the first opposing card ability that triggers this engagement. Its card keeps its base value.'});
export const ASSASSIN=Object.freeze({id:'assassin',name:'Assassin',cost:15,desc:'After the next draw, remove the highest-ranked card from the enemy hand for the rest of the match. No replacement.'});
export const priorUnlock=Object.freeze({countermeasure:'resource',assassin:'ascend'});

export function counterCard(s,owner,effect,rank){
 const side=1-owner, p=s.players[side];
 if(p.faction!=='Afton Down'||p.ability!==COUNTERMEASURE.id||p.counterUsed)return false;
 p.counterUsed=true;
 (s.aftonEvents??=[]).push({type:'countermeasure',side,effect,rank});
 return true;
}

export function removeTargets(s,order){
 for(const [side,p] of s.players.entries()){
  if(p.faction!=='Afton Down'||p.ability!==ASSASSIN.id)continue;
  const foe=s.players[1-side];
  if(!foe.hand.length)continue;
  const index=foe.hand.reduce((best,rank,i)=>order(rank)>order(foe.hand[best])?i:best,0);
  const [rank]=foe.hand.splice(index,1);
  (foe.removed??=[]).push(rank);
  (s.aftonEvents??=[]).push({type:'assassin',side,rank});
 }
}

export const counterEffects=Object.freeze({mutation:'Mutation',overclock:'Overclock',singularity:'Singularity',infiltration:'Infiltration',queen:'Queen extra play',drone:'Drone swarm extra play'});
