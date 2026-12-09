import {value,ALIEN,DRONE,DEMON,QUEEN,deploymentLimit} from './engine-v1092.mjs';
import {PREDATOR} from './predator-v1043.mjs';
// Advice sees only own hand, public deployment, public HP and phase, never opposing hidden cards.
export function tacticalTip({round,rounds,own,enemy,turn}){
 const hand=own.hand||[],played=own.played||[],op=enemy.played||[],left=deploymentLimit(own)-played.length;
 if(turn!==0)return 'Watch their deployment. Your next decision can change the engagement.';
 if(own.faction===ALIEN){
  if(hand.includes(QUEEN)&&!played.includes(QUEEN))return 'Carty suggests: The Queen draws a card and opens another deployment.';
  const drones=played.filter(r=>r===DRONE).length;if(drones+hand.filter(r=>r===DRONE).length>=3&&drones<3)return 'Carty suggests: Three Drones unlock an extra deployment.';
  if(played.filter(r=>r===DEMON).length+hand.filter(r=>r===DEMON).length>=2&&!['Alien Collective',PREDATOR].includes(enemy.faction))return 'Carty suggests: Two Demons can suppress human CP income.';
  return 'Carty suggests: Plan around extra deployments, not just individual card values.';
 }
 if(own.faction===PREDATOR)return own.lossStreak?'Carty suggests: Each Gladiator gains +'+own.lossStreak+' from your losing streak.':'Carty suggests: You have only two deployments. Make each card count.';
 const required=[2,3,4].filter(r=>!played.includes(r));
 if(played.every(r=>[2,3,4].includes(r))&&new Set(played).size===played.length&&required.length===left&&required.every(r=>hand.includes(r)))return 'Carty suggests: Complete Small Straight (2, 3, 4) for +18 score.';
 const last=played.at(-1);
 if(own.life<=3)return 'Carty suggests: HP is critical. Prioritize surviving this engagement.';
 if(round===rounds)return 'Carty suggests: Final round. No need to save your strongest cards.';
 if(own.faction==='Diamonds'&&!played.length&&op.length&&hand.some(r=>r<op[0]))return 'Carty suggests: Open below their first rank to earn your +3 bonus.';
 if(own.faction==='Verd'&&last!=null&&hand.some(r=>r>last))return 'Carty suggests: Continue ascending to earn your faction bonus.';
 if(own.faction==='Boffin'&&last!=null&&hand.some(r=>r<last))return 'Carty suggests: Continue descending to earn your faction bonus.';
 if(own.faction==='Afton Down'&&hand.some(r=>op.includes(r)))return 'Carty suggests: Match a deployed enemy rank for bonus score.';
 if(hand.includes(14)&&hand.filter(r=>r!==14).length>=left&&own.life>5&&enemy.life>3&&round<rounds)return 'Carty suggests: Consider saving your Ace for the next round if you can win without it.';
 if(own.cp>=4)return 'Carty suggests: Save CP when a stronger ability could matter more next round.';
 return 'Carty suggests: Balance this round’s score against the strength of your next hand.';
}
