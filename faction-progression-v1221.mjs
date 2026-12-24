// Permanent cumulative XP milestones. XP is never spent. Shared with the online engines.
export const FACTION_XP=Object.freeze({
 Diamonds:Object.freeze({retreat:0,shield:500,recall:1000,'full-offensive':2000,elite:4000,iron:7500}),
 Verd:Object.freeze({mutation:0,growth:500,overgrowth:1000,'parasitic-roots':1500,symbiosis:2000,'full-offensive':3000,predatory:4000,'undying-roots':6000,apex:7500,'mass-extinction':10000}),
 'Afton Down':Object.freeze({regen:0,countermeasure:500,harmony:1000,'afton-straight-4':2000,reckoning:3000,infiltration:4000,restore:5000,assassin:7500,'afton-straight-5':10000}),
 Boffin:Object.freeze({surveil:0,analysis:500,overclock:1000,'full-offensive':2000,advanced:4000,'systems-sabotage':5000,singularity:7500}),
 'Alien Collective':Object.freeze({'swarm-ascendancy':0,'synaptic-network':4000}),
 Crystalline:Object.freeze({})
});
export const UNIVERSAL_XP=Object.freeze({zombify:0,'illegal-upgrade':0,boomerang:1000,'warp-world':2000,'shield-breaker':4000,ghost:4000,annex:7500,reverse:10000});
export const CRYSTALLINE_GATE=Object.freeze({xp:10000,wins:35,sessions:4,matchesPerSession:3,breakMinutes:30});
const number=v=>Number.isFinite(Number(v))?Math.max(0,Math.floor(Number(v))):0;
const has=(o,k)=>o!=null&&Object.hasOwn(o,k);
export const isUniversalMilestone=id=>has(UNIVERSAL_XP,id);
export function xpMilestone(f,id){return isUniversalMilestone(id)?UNIVERSAL_XP[id]:has(FACTION_XP[f],id)?FACTION_XP[f][id]:null}
// The server returns progression from the ledger. Standalone/test callers can supply equivalent profile facts.
export function progressionOf(profile){
 const p=profile?.progression;
 if(p&&typeof p==='object')return {accountXp:number(p.accountXp),factionXp:p.factionXp??{},wins:number(p.wins),sessions:number(p.sessions),legacyUnlocks:p.legacyUnlocks??{},founderCpPlaytest:p.founderCpPlaytest===true,crystallineUnlocked:p.crystallineUnlocked===true};
 return {accountXp:number(profile?.xp),factionXp:Object.fromEntries(Object.entries(profile?.factions??{}).map(([f,a])=>[f,number(a?.xp)])),wins:number(profile?.eligibleWins),sessions:number(profile?.qualifyingSessions),legacyUnlocks:profile?.unlocks??{},founderCpPlaytest:profile?.founderCpPlaytest===true,crystallineUnlocked:false};
}
export function xpForAbility(profile,f,id){const p=progressionOf(profile);return isUniversalMilestone(id)?p.accountXp:number(p.factionXp[f]);}
export function legacyPurchaseId(id){return id==='afton-straight-4'||id==='afton-straight-5'?'full-offensive':id;}
export function abilityUnlocked(profile,f,id){
 const requirement=xpMilestone(f,id);if(requirement===null)return false;
 const p=progressionOf(profile);if(p.founderCpPlaytest||xpForAbility(profile,f,id)>=requirement)return true;
 const ids=Array.isArray(p.legacyUnlocks[f])?p.legacyUnlocks[f]:[];
 const key=legacyPurchaseId(id),alias=f==='Afton Down'?({countermeasure:'resource',assassin:'ascend'}[key]):null;
 return ids.includes(id)||ids.includes(key)||!!(alias&&ids.includes(alias));
}
export function crystallineProgress(profile){
 const p=progressionOf(profile),g=CRYSTALLINE_GATE;
 // Once earned on the server, the gate is durable. No founder bypass for faction play.
 return {...g,accountXp:p.accountXp,eligibleWins:p.wins,qualifyingSessions:p.sessions,unlocked:p.crystallineUnlocked||((p.accountXp>=g.xp||p.wins>=g.wins)&&p.sessions>=g.sessions)};
}
export const factionPlayable=(profile,f)=>f!=='Crystalline'||crystallineProgress(profile).unlocked;
export function crystallineProgressText(profile){
 const p=crystallineProgress(profile);return p.unlocked?'Crystalline unlocked':`${Math.min(p.accountXp,p.xp).toLocaleString()} / ${p.xp.toLocaleString()} XP or ${Math.min(p.eligibleWins,p.wins)} / ${p.wins} wins · ${Math.min(p.qualifyingSessions,p.sessions)} / ${p.sessions} sessions`;
}
export function abilityProgressText(profile,f,id){
 const milestone=xpMilestone(f,id);if(milestone===null)return 'Unavailable';
 if(milestone===0)return 'Starter ability';
 const label=isUniversalMilestone(id)?'Account XP':f+' XP';
 const current=xpForAbility(profile,f,id),p=progressionOf(profile);
 if(current<milestone&&abilityUnlocked(profile,f,id)&&!p.founderCpPlaytest)return 'Previously earned · '+milestone.toLocaleString()+' '+label;
 return `${Math.min(xpForAbility(profile,f,id),milestone).toLocaleString()} / ${milestone.toLocaleString()} ${label}`;
}
