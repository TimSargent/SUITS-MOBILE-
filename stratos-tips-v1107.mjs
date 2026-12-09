import {value,ALIEN,DRONE,DEMON,QUEEN,deploymentLimit} from './engine-v1092.mjs';
import {PREDATOR} from './predator-v1043.mjs';
// Advice sees only own hand, public deployment, public HP and phase, never opposing hidden cards.
export function tacticalTip({round,rounds,own,enemy,turn}){
 const hand=own.hand||[],played=own.played||[],op=enemy.played||[],left=deploymentLimit(own)-played.length;
 if(turn!==0)return 'Watch their cards before your next move.';
 if(own.faction===ALIEN){
  if(hand.includes(QUEEN)&&!played.includes(QUEEN))return 'STRATOS suggests: Play the Queen for an extra card and deployment.';
  const drones=played.filter(r=>r===DRONE).length;if(drones+hand.filter(r=>r===DRONE).length>=3&&drones<3)return 'STRATOS suggests: Three Drones unlock an extra play.';
  if(played.filter(r=>r===DEMON).length+hand.filter(r=>r===DEMON).length>=2&&!['Alien Collective',PREDATOR].includes(enemy.faction))return 'STRATOS suggests: Two Demons can reduce enemy CP.';
  return 'STRATOS suggests: Plan for extra deployments.';
 }
 if(own.faction==='Mimics')return 'STRATOS suggests: Copy their second card or exchange a strong recent deployment.';
 if(own.faction==='Crystalline')return 'STRATOS suggests: Hold cards to grow +2 each round, up to +6.';
 if(own.faction===PREDATOR)return own.lossStreak?'STRATOS suggests: Each Gladiator gets +'+own.lossStreak+' per card from your loss streak.':'STRATOS suggests: Only two deployments. Make them count.';
 const required=[2,3,4].filter(r=>!played.includes(r));
 if(played.every(r=>[2,3,4].includes(r))&&new Set(played).size===played.length&&required.length===left&&required.every(r=>hand.includes(r)))return 'STRATOS suggests: Complete 2–3–4 for +18 score.';
 const last=played.at(-1);
 if(own.life<=3)return 'STRATOS suggests: HP is critical. Focus on surviving.';
 if(round===rounds)return 'STRATOS suggests: Final round. Use your strongest cards.';
 if(own.faction==='Diamonds'&&!played.length&&op.length&&hand.some(r=>r<op[0]))return 'STRATOS suggests: Open lower for +3 score.';
 if(own.faction==='Verd'&&last!=null&&hand.some(r=>r>last))return 'STRATOS suggests: Play higher to earn your ascending bonus.';
 if(own.faction==='Boffin'&&last!=null&&hand.some(r=>r<last))return 'STRATOS suggests: Play lower to earn your descending bonus.';
 if(own.faction==='Afton Down'&&hand.some(r=>op.includes(r)))return 'STRATOS suggests: Match an enemy rank for bonus score.';
 if(hand.includes(14)&&hand.filter(r=>r!==14).length>=left&&own.life>5&&enemy.life>3&&round<rounds)return 'STRATOS suggests: Save your Ace if you can win without it.';
 if(own.cp>=4)return 'STRATOS suggests: Consider saving CP for a stronger ability.';
 return 'STRATOS suggests: Balance this round with your next hand.';
}
