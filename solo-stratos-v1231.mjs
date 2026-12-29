// Veteran-only tuning. Keep the tested v1.2.30 XP gate, command, offensive,
// Recruit and OP policies unchanged. Dedicated Collective threat tiers are
// separate challenges, not ordinary Veteran matches.
import {soloCard as previousCard} from './solo-stratos-v1230.mjs';
import {ALIEN,canDeployRank,value} from './suits-core.mjs';
import {distinctCombatChoices,warpActive} from './universal-abilities-v1155.mjs';
export {soloArsenal,soloDifficulty,soloOffensive,chooseSoloCommand} from './solo-stratos-v1230.mjs';

export const VETERAN_PRECISION = Object.freeze({lapseChance:0.18,maxPointGap:3});

// Sometimes conserve a strong card (or misread a Warp World play) by making a
// nearby, legal choice. Never modify the draw, HP, CP, rules or hidden cards.
export function veteranAlternative(s,rank,rng=Math.random) {
  const p=s.players[1];
  if(p.faction===ALIEN&&p.alienTier!=='scout')return rank;
  const warp=warpActive(s.players),direction=warp?-1:1;
  const alternatives=distinctCombatChoices(p.hand.filter(r=>canDeployRank(p,r)),1)
    .filter(r=>{
      const gap=direction*(value(rank)-value(r));
      return gap>0&&gap<=VETERAN_PRECISION.maxPointGap;
    });
  if(!alternatives.length||rng()>=VETERAN_PRECISION.lapseChance)return rank;
  // Pick a plausible slightly weaker card rather than a random terrible play.
  return alternatives[Math.floor(rng()*alternatives.length)];
}

export function soloCard(s,style,rng=Math.random) {
  const rank=previousCard(s,style,rng);
  return style==='veteran'&&rank!==undefined?veteranAlternative(s,rank,rng):rank;
}
