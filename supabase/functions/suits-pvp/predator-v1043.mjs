// Predator IDs must stay distinct from the human ranks Q, K, and A.
export const PREDATOR='Predator';
export const PREDATOR_DECK=Object.freeze([...Array(6).fill(212),...Array(3).fill(213),214,214,215,216]);
export const isPredatorCard=rank=>Number.isInteger(rank)&&rank>=212&&rank<=216;
export const predatorValue=rank=>isPredatorCard(rank)?rank-200:undefined;
export const isPredator=player=>player.faction===PREDATOR;
export const predatorScore=player=>{
 const perCard=player.lossStreak??0;
 return {perCard,total:perCard*player.played.length};
};
export const nextPredatorStreak=(streak,score,enemyScore)=>score<enemyScore?(streak??0)+1:0;

// Opponent effects that discard a deployed card must consult this rule.
// It does not govern hand discards, swaps that leave both cards deployed, or normal round cleanup.
export function canOpponentDiscardDeployed(s, targetSide, slot){
 const card=s.players[targetSide]?.played[slot];
 return card!=null&&!isPredatorCard(card);
}
