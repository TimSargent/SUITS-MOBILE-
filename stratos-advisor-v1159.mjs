// STRATOS: read-only, bounded tactical search. No opponent hand or deck is consulted.
import {breakdown,canDeployRank,deploymentLimit,deployedValue,value,label,ALIEN,DRONE,DEMON,QUEEN,earnsCP,standardRules} from './suits-core.mjs';
import {printed,cardNote} from './universal-abilities-v1155.mjs';
const human=['Diamonds','Verd','Afton Down','Boffin'];
const short=(r)=>label(r)+(cardNote(r)?' ('+value(r)+' pts)':'');
const shield=(p,d)=>({shield:3,iron:10,ascend:4}[p.ability]||0)+(d.signature?.shield??0);
const publicEnemy=e=>({faction:e.faction,played:[...(e.played??[])],life:e.life,cp:e.cp,ability:e.ability??(e.swarmActive?'swarm-ascendancy':null),fieldValues:{...(e.fieldValues??{})},universalHalf:[...(e.universalHalf??[])],offensiveLength:e.offensiveLength,alienTier:e.alienTier,biomass:e.biomass,lossStreak:e.lossStreak,counterUsed:e.counterUsed,cancelledQueen:e.cancelledQueen,cancelledDrone:e.cancelledDrone,singularityCancelled:e.singularityCancelled,signatureRanks:e.signatureRanks?[...e.signatureRanks]:undefined,handCount:Number.isFinite(e.handCount)?e.handCount:null});
function advance(p,r,opp,cfg){
 const i=p.hand.indexOf(r),q={...p,hand:p.hand.filter((_,k)=>k!==i),played:[...p.played,r],signatureRanks:[...(p.signatureRanks??p.played.map(printed)),printed(r)]};
 if(p.allInCards)q.allInCards=[...p.allInCards,r];
 if(q.faction===ALIEN&&opp.ability==='countermeasure'&&!opp.counterUsed){if(printed(r)===QUEEN)q.cancelledQueen=true;if(printed(r)===DRONE&&q.played.filter(x=>printed(x)===DRONE).length===3)q.cancelledDrone=true;}
 return q;
}
function enemyScenarios(own,e,cfg){
 // Estimate unknown deployments from public faction ranges, not the actual hidden cards.
 const missing=Math.max(0,deploymentLimit(e)-e.played.length);
 const count=e.handCount===null?missing:Math.min(missing,e.handCount);
 if(!count)return [e];
 const revealed=[...(own.revealed??[])].filter(r=>Number.isFinite(value(r))).sort((a,b)=>value(b)-value(a));
 const guesses=e.faction===ALIEN?[DRONE,DEMON,DEMON]:e.faction==='Crystalline'?[470,481,483]:[4,8,13];
 return guesses.map((r,i)=>{
  const unknown=Array.from({length:count},(_,k)=>revealed[k]??(human.includes(e.faction)&&e.faction==='Verd'?Math.min(14,r+k):human.includes(e.faction)&&e.faction==='Boffin'?Math.max(2,r-k):r));
  return {...e,played:[...e.played,...unknown]};
 });
}
function score(p,e,cfg,round,rounds,scenarios){
 const warp=p.ability==='warp-world'||e.ability==='warp-world';
 const estimate=(q,o)=>{const x=breakdown(q,o,cfg);if(o.ability==='shield-breaker'&&q.played.length){const high=Math.max(...q.played.map((r,k)=>deployedValue(q,r,k)));x.total-=Math.ceil(high/2)}return x};
 let utility=0,damage=0,loss=0,ownScore=0,bonus=0,signature=null,knockouts=0;
 const late=round>=rounds,conserve=late?0:p.life<=3?.10:.30;
 for(const o of scenarios){
  const x=estimate(p,o),y=estimate(o,p),margin=(warp?-1:1)*(x.total-y.total);
  const dealt=Math.min(e.life,Math.max(0,margin-shield(o,y))),taken=Math.min(p.life,Math.max(0,-margin-shield(p,x)));
  let gain=dealt*1.15-taken*(p.life<=5?2.7:1.55);
  if(dealt>=e.life){gain+=45;knockouts++}if(taken>=p.life)gain-=65;
  if(p.allInCards&&dealt<e.life)gain-=85;
  if(late)gain+=p.life-taken>e.life-dealt?16:p.life-taken<e.life-dealt?-16:0;
  // Retain high cards for future rounds; crystals also benefit from retention growth.
  gain+=conserve*p.hand.reduce((n,r)=>n+value(r)+(p.faction==='Crystalline'?Math.min(2,Math.max(0,6-2*((printed(r)-400)%10))):0),0);
  if(x.signature?.nextDraw&&!late)gain+=1.8;
  if(cfg.hiveInterference&&p.faction===ALIEN&&earnsCP(e)&&e.faction!==ALIEN&&p.played.filter(r=>printed(r)===DEMON).length>=2&&!late)gain+=1.2;
  utility+=gain;damage+=dealt;loss+=taken;ownScore+=x.total;bonus+=x.faction;signature=x.signature??signature;
 }
 const n=scenarios.length;
 return {utility:utility/n,damage:damage/n,loss:loss/n,score:ownScore/n,bonus:bonus/n,signature,knockouts,scenarioCount:n,complete:p.played.length>=deploymentLimit(p)};
}
export function recommend({own,enemy,turn=0,round=1,rounds=5,cfg={},ranked=false}){
 if(ranked||turn!==0||!own?.hand?.length)return null;
 // Online views intentionally omit private effect internals. The authoritative
 // legalRanks list can exclude temporarily blocked tokens (e.g. Boomerang).
 // Carry the exclusions into every simulated continuation; never reintroduce them.
 const blocked=Array.isArray(own.legalRanks)?own.hand.filter(r=>!own.legalRanks.includes(r)):[];
 const p={...own,hand:[...own.hand],played:[...(own.played??[])],universalBlocked:[...new Set([...(own.universalBlocked??[]),...blocked])]},e=publicEnemy(enemy),rules={...standardRules(),...cfg};
 if(p.played.length>=deploymentLimit(p))return null;
 const scenarios=enemyScenarios(p,e,rules),legal=[...new Set(p.hand.filter(r=>canDeployRank(p,r)))];
 if(!legal.length)return null;
 let best=null;for(const first of legal){
  let count=0,candidate=null;
  const visit=(q,seq)=>{
   if(++count>350)return;
   const next=q.played.length<deploymentLimit(q)?[...new Set(q.hand.filter(r=>canDeployRank(q,r)))]:[];
   if(!next.length||count>=350){
    const d=score(q,e,rules,round,rounds,scenarios),entry={...d,rank:first,sequence:seq,retained:q.hand};
    if(!candidate||entry.utility>candidate.utility+1e-8)candidate=entry;return;
   }
   for(const r of next){if(count>=350)break;visit(advance(q,r,e,rules),[...seq,r]);}
  };
  visit(advance(p,first,e,rules),[first]);
  if(candidate&&(!best||candidate.utility>best.utility+1e-8))best=candidate;
 }
 return best;
}
export function tacticalAdvice(ctx){
 const {own:p,enemy:e,turn,round,rounds}=ctx;if(turn!==0)return 'Watch their next deployment; reassess when it is your turn.';
 const warp=p.ability==='warp-world'||e.ability==='warp-world';
 if(ctx.infiltration&&value(ctx.infiltration.rank)>=5&&!warp)return 'Use Infiltration now: trade your 2 for their '+short(ctx.infiltration.rank)+'.';
 if(ctx.verdOptions?.length&&p.ability==='parasitic-roots'&&!warp){const r=[...ctx.verdOptions].sort((a,b)=>value(b)-value(a))[0];if(value(r)>=Math.max(0,...p.hand.map(value)))return 'Parasitic Roots: borrow their discarded '+short(r)+' instead of spending a card from your hand.'}
 if(ctx.verdOptions?.length>=2&&p.ability==='symbiosis'&&!warp){const [a,b]=[...new Set(ctx.verdOptions)].sort((a,b)=>value(b)-value(a));if(b!==undefined&&value(a)+value(b)>Math.max(0,...p.hand.map(value))+5)return 'Symbiosis: fuse '+short(a)+' + '+short(b)+'; keep your other deployments at ranks 2–10 to avoid sacrifice.'}
 const best=recommend(ctx);if(!best)return 'No ordinary deployment available. Review your active ability.';
 const r=best.rank,lead='Play '+short(r)+'. ';
 if(warp)return lead+'Warp World rewards the lower total; preserve low-score options.';
 if(p.allInCards)return lead+'All In is active; you must knock them out or lose.';
 if(p.faction===ALIEN&&printed(r)===QUEEN&&!p.cancelledQueen&&!p.played.some(x=>printed(x)===QUEEN))return lead+(e.ability==='countermeasure'?'Their Countermeasure may block the extra deployment.':'The Queen can draw a card and unlock another deployment.');
 if(p.faction===ALIEN&&printed(r)===DRONE&&best.sequence.concat(p.played).filter(x=>printed(x)===DRONE).length>=3&&!p.cancelledDrone)return lead+'Three Drones can unlock an additional deployment.';
 if(best.signature)return lead+best.signature.name+(best.signature.nextDraw?' can earn an extra draw next round.':' can block 3 incoming damage.');
 if(p.target===r&&['overclock','mutation'].includes(p.ability))return lead+'Trigger '+(p.ability==='overclock'?'Overclock for +4':'Mutation for +2')+' score.';
 if(p.faction==='Afton Down'&&best.bonus>=7)return lead+(best.sequence.length>1?'Then '+best.sequence.slice(1).map(short).join(' → ')+' to complete your straight.':'Complete your straight.');
 if(p.faction==='Diamonds'&&!p.played.length&&e.played?.length&&breakdown({...p,played:[r]},publicEnemy(e),{...standardRules(),...ctx.cfg}).faction===3)return lead+'Open below their '+short(e.played[0])+' for the +3 faction bonus.';
 if(p.faction==='Verd'&&best.sequence.length>1&&best.bonus>0&&best.sequence.some((r,i)=>i>0&&printed(r)>printed(best.sequence[i-1])))return lead+'Sequence '+best.sequence.map(short).join(' → ')+' for ascending points.';
 if(p.faction==='Boffin'&&best.sequence.length>1&&best.bonus>0&&best.sequence.some((r,i)=>i>0&&printed(r)<printed(best.sequence[i-1])))return lead+'Sequence '+best.sequence.map(short).join(' → ')+' for descending points.';
 if(best.knockouts===best.scenarioCount&&best.complete)return lead+'Your planned sequence threatens a knockout if their score stays in the estimated range.';
 if(p.life<=3)return lead+'Prioritize survival with your strongest available line.';
 if(round<rounds&&best.retained.length){const saved=[...best.retained].sort((a,b)=>value(b)-value(a))[0];if(p.faction==='Crystalline')return lead+'Retain '+short(saved)+' for potential growth next round.';if(value(saved)>value(r)&&value(saved)>=9)return lead+'Keep '+short(saved)+' in reserve for a later engagement.'}
 if(p.faction==='Alien Collective'&&printed(r)===DEMON&&best.sequence.concat(p.played).filter(x=>printed(x)===DEMON).length>=2&&human.includes(e.faction))return lead+'Two Demons can reduce enemy CP income.';
 return lead+(best.sequence.length>1?'Plan '+best.sequence.map(short).join(' → ')+'.':'Projected line: '+Math.round(best.score)+' score before unresolved effects.');
}
export function commandAdvice({own:p,enemy:e,options=[],round=1,rounds=5,life=15}){
 const legal=options.filter(x=>x.owned!==false&&!x.reason&&Number.isFinite(x.cost)&&x.cost<=p.cp);
 const has=id=>legal.find(x=>x.id===id),missing=Math.max(0,life-p.life),weak=p.life<=5,late=round>=rounds;
 const pick=(id,why)=>{const a=has(id);return a?a.name+' · '+a.cost+' CP. '+why:null};
 if(!legal.length)return 'Save CP; no equipped ability is currently available.';
 if(weak||missing>=5){const x=(missing>=5&&pick('restore','Recover HP before the next engagement.'))||(weak&&pick('iron','Block up to 10 damage to stay alive.'))||(missing>=2&&pick('regen','Recover HP before combat.'))||(weak&&pick('shield','Block up to 3 incoming damage.'));if(x)return x}
 if(p.faction==='Boffin'&&p.hand.includes(2)&&has('advanced'))return pick('advanced','Disrupt their hand; keep your 2 for Systems Sabotage if equipped and affordable.');
 if(p.faction==='Afton Down'&&has('infiltration')&&p.hand.includes(2))return pick('infiltration','Use the 2 to capture a strong opposing deployment if the ability triggers.');
 if(p.faction==='Verd'&&has('symbiosis')&&p.discard?.length>=2)return pick('symbiosis','Fuse two discarded cards; plan other deployments at ranks 2–10.');
 if(p.faction==='Alien Collective'&&has('swarm-ascendancy')&&p.hand.filter(r=>printed(r)===DRONE).length>=2)return pick('swarm-ascendancy','Boost Drones, but Demons cannot deploy.');
 if(has('zombify')&&p.discard?.some(r=>value(r)>=9))return pick('zombify','Recover a high-value discard at −2 attack; it is exiled after use.');
 if(late){const x=(missing>=2&&pick('regen','Recover HP for the final engagement.'))||pick('singularity','Amplify your highest deployed card.')||pick('apex','Gain +9 score.')||pick('elite','Gain +5 score.')||pick('predatory','Gain +6 score.');if(x)return x;return legal[0].name+' is available. Spend CP only if it improves the final engagement.'}
 return 'Save CP if your current hand can compete; keep options open for later engagements.';
}
