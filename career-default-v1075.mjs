export function mostPlayedFaction(profile,options,fallback='Diamonds'){
 const played=p=>['wins','losses','draws'].reduce((sum,key)=>sum+(Number.isSafeInteger(p?.[key])&&p[key]>0?p[key]:0),0);
 const records=(profile?.history||[]).filter(x=>options.includes(x?.faction)&&['win','loss','draw'].includes(x.outcome));
 const counts=new Map(options.map(f=>[f,Math.max(played(profile?.factions?.[f]),records.filter(r=>r.faction===f).length)]));
 const max=Math.max(0,...counts.values());
 if(!max)return fallback;
 const recent=[...records].reverse().find(r=>counts.get(r.faction)===max);
 return recent?.faction||options.find(f=>counts.get(f)===max)||fallback;
}

// Random Career matches draw uniformly from the other eligible factions.
// Only exclude the previous opponent when there is a genuine alternative.
export function chooseCareerOpponent(selection,pool,previous=null,rng=Math.random){
 if(selection!=='random')return selection;
 const eligible=[...new Set(pool)];
 const alternatives=eligible.filter(f=>f!==previous);
 const choices=alternatives.length?alternatives:eligible;
 if(!choices.length)throw new Error('No eligible Career opponents');
 return choices[Math.floor(rng()*choices.length)];
}
export function careerReplayLabel(selection){return selection==='random'?'Next opponent':'Rematch'}
