// Competitive nameplates use server ratings, never lifetime XP.
export function skillNumber(rating){return Number.isFinite(rating)?Math.max(1,Math.min(50,1+Math.floor((rating-1000)/20))):null}
export function rankedName(name,record){const n=skillNumber(record?.rating);return name+' [Skill '+(n===null?'—':n)+(record?.ranked===false?' · Unranked':'')+']'}
export function createRankBook(api,{ttl=20000,now=()=>Date.now()}={}){
 const cache=new Map();let generation=0;
 return {label(name){return rankedName(name,cache.get(name)?.record)},record(name){return cache.get(name)?.record},seed(name,skill){if(typeof name==='string'&&name)cache.set(name,{record:skill?{rating:skill.rating,ranked:true}:{rating:1000,ranked:false},at:now()})},clear(){generation++;cache.clear()},async refresh(names,{force=false}={}){
  const list=[...new Set(names.filter(n=>typeof n==='string'&&n.length>0&&n.length<=24))].filter(n=>force||!cache.has(n)||now()-cache.get(n).at>=ttl);
  const gen=generation;let changed=false;
  for(let i=0;i<list.length;i+=100){try{const rows=await api.rankLabels(list.slice(i,i+100));if(gen!==generation)return false;for(const r of rows||[]){if(!list.includes(r.screen_name)||!Number.isFinite(r.rating)||typeof r.ranked!=='boolean')continue;const prev=cache.get(r.screen_name)?.record;changed=changed||prev?.rating!==r.rating||prev?.ranked!==r.ranked;cache.set(r.screen_name,{record:r,at:now()})}}catch{/* retain last verified value; never invent a rating */}}
  return changed;
 }};
}
