// Stable entry point for all SUITS rules consumers. Keep one canonical implementation.
export * from './engine-v1109.mjs';
export {PREDATOR} from './predator-v1043.mjs';
export {MIMICS,CRYSTALLINE,NEW_RACES} from './new-races-v1109.mjs';
import {factions,ALIEN} from './engine-v1109.mjs';
import {PREDATOR} from './predator-v1043.mjs';
import {NEW_RACES} from './new-races-v1109.mjs';
export const CORE_VERSION='1.1.18';
export const ALL_FACTIONS=Object.freeze([...factions,ALIEN,PREDATOR,...NEW_RACES]);
// Mode-specific progression and matchmaking are policies, not alternate rules engines.
export const standardRules=()=>({cpEconomy:'1122',fogOfWarEnabled:true,life:15,rounds:5,hand:5,income:5,damagePerPoint:1,advancedReconDisruption:true,secondChance:[true,true],systemsSabotage:[true,true],aftonStraight:true,aftonExpanded:true,smallStraight:false,smallStraightBonus:0,infiltration:true,allIn:true,signatureCombos:true,hiveInterference:true,phasedRounds:true,fullOffensive:true,playerAlienTier:'swarm',alienTier:'swarm'});
