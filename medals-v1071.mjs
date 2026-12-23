import {scoreMargin} from './universal-abilities-v1155.mjs';
import {ALIEN} from './engine-v1071.mjs';

// Combat medals and behavior telemetry, v0.5.4. Existing XP rewards are not duplicated.
export const medals={
first:['First Strike','⚔','Win the opening engagement',0],
double:['Double Strike','Ⅱ','Win two consecutive engagements',0],
triple:['Triple Strike','Ⅲ','Win three consecutive engagements',0],
devastation:['Devastation','✹','Inflict at least 10 actual HP damage in one engagement',50],
iron:['Iron Defense','⬟','Completely block an incoming attack',25],
last:['Last Stand','♥','Win with exactly 1 HP',0],
blitz:['Blitz','ϟ','Knockout in round one',0],
rapid:['Rapid Dominance','ϟ','Knockout in round two',0],
decisive:['Decisive Victory','✦','Knockout in round three',0],
untouched:['Untouchable','◇','Win without taking damage',0],
sweep:['Clean Sweep','♛','Win every engagement',0],
evolution:['Evolution','♣','Double a maximum ascending bonus with Overgrowth',25],
calculated:['Calculated Strike','♠','Win with an enhanced Overclock card deployed',25],
rebirth:['Rebirth','♥','Recover at least 6 HP in preparation',25],
overwhelmingNumbers:['Overwhelming Numbers','⋮','As the Collective, deploy three Drones in one engagement to trigger a bonus play',0],
weComeInPeace:['We Come in Peace','☮','Win as the Collective without triggering an extra play from Drones or the Queen',0],
swarmBreaker:['Swarm Breaker','✧','Defeat the Collective after it triggers an extra play from Drones or the Queen',0]};
export function collectiveMedals(s){
 const ids=[], mine=s.players[0].faction===ALIEN, enemy=s.players[1].faction===ALIEN;
 if(mine&&s.result?.extraPlayTriggers?.[0]?.includes('drone'))ids.push('overwhelmingNumbers');
 if(s.phase==='end'&&s.winner===0){
  if(mine&&s.log.length&&s.log.every(round=>round.extraPlayTriggers?.[0]?.length===0))ids.push('weComeInPeace');
  if(enemy&&s.log.some(round=>round.extraPlayTriggers?.[1]?.length>0))ids.push('swarmBreaker');
 }
 return ids;
}
export function collect(s,before){const r=s.result;if(!r)return [];let ids=[],win=scoreMargin(r.scores[0],r.scores[1],r.warp)>0,run=0;for(const x of s.log){if(scoreMargin(x.scores[0],x.scores[1],x.warp)>0)run++;else if(scoreMargin(x.scores[0],x.scores[1],x.warp)<0)run=0}if(win&&r.round===1)ids.push('first');if(win&&run===2)ids.push('double');if(win&&run===3)ids.push('triple');if(before[1]-r.life[1]>=10)ids.push('devastation');if(r.rawDamage[0]>0&&r.damage[0]===0&&r.blocked[0]>0)ids.push('iron');if(r.abilities[0]==='overgrowth'&&r.details[0].faction===2&&r.details[0].upgrade===2)ids.push('evolution');if(win&&r.abilities[0]==='overclock'&&r.details[0].upgrade===4)ids.push('calculated');if(r.round>1&&before[0]-s.log.at(-2).life[0]>=6)ids.push('rebirth');if(s.phase==='end'&&s.winner===0){if(r.life[0]===1)ids.push('last');if(r.life[1]===0&&r.round<=3)ids.push(['','blitz','rapid','decisive'][r.round]);if(s.log.every(x=>x.damage[0]===0))ids.push('untouched');if(s.log.every(x=>scoreMargin(x.scores[0],x.scores[1],x.warp)>0))ids.push('sweep')}return ids.concat(collectiveMedals(s))}
export function behavior(){return {decisions:0,highCards:0,openingHigh:0,openingChoices:0,highAvailable:0,cpSaved:0,cpDecisions:0,cpSpent:0,offense:0,defense:0,intel:0,exchange:0,factionBonus:0,rounds:0,choices:[]}}
export function cardDecision(b,p,r,round){b.decisions++;if(r>=10)b.highCards++;if(!p.played.length){b.openingChoices++;if(p.hand.some(x=>x>=10)){b.highAvailable++;if(r>=10)b.openingHigh++}}b.choices.push({round,rank:r,hand:[...p.hand],slot:p.played.length})}
export function cpDecision(b,p,id,cost){b.cpDecisions++;if(!id)b.cpSaved++;else{b.cpSpent+=cost;if(['mutation','overgrowth','predatory','apex','elite','overclock','singularity','harmony'].includes(id))b.offense++;else if(['shield','iron','regen','restore','ascend'].includes(id))b.defense++;else if(['surveil','analysis','advanced'].includes(id))b.intel++;else b.exchange++}}
export function awardMedals(p,r,ids){if(!r?.eligible)return; p.medals??={};let counts={};for(const id of ids){if(!medals[id])continue;counts[id]=(counts[id]||0)+1;p.medals[id]=(p.medals[id]||0)+1}let extra=0;for(const [id,n] of Object.entries(counts)){let xp=medals[id][3]*n;if(xp){r.rows.push({name:medals[id][0]+' medal'+(n>1?' ×'+n:''),xp});extra+=xp}}p.xp+=extra;p.spendable+=extra;r.after+=extra;r.total+=extra;let rec=p.history.at(-1);rec.xp+=extra;rec.medals=counts;p.factions[rec.faction].xp+=extra}
