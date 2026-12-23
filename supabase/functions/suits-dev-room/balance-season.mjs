// Explicit rules + AI cohort, independent of cosmetic build numbers.
// Historical rows are never rewritten. All results are from the player's perspective.
export const SEASON='reactions-stratos-2026-12';
export const POLICY='faction-aware-v2';
const FACTIONS=new Set(['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline','Mimics','Vanguard','Predator','The Vanguards']);
const MODES=['career','competitive'], DIFFICULTIES=['recruit','veteran','overpowered','adaptive','legendary'];
const abilities=new Set(['boomerang','warp-world','shield-breaker','annex','zombify','illegal-upgrade','ghost','reverse','systems-sabotage']);
export function balanceFilters(body={}){
 const mode=body.mode??'all',difficulty=body.difficulty??'all';
 if(!['all',...MODES].includes(mode)||!['all',...DIFFICULTIES].includes(difficulty))return null;
 return {mode,difficulty};
}
const pct=(a,b)=>b?Math.round(1000*a/b)/10:null;
const record=()=>({matches:0,wins:0,losses:0,draws:0,rounds:0,knockouts:0});
function summarize(a){return {...a,winRate:pct(a.wins,a.matches),knockoutRate:pct(a.knockouts,a.matches),averageRounds:a.matches?Math.round(10*a.rounds/a.matches)/10:null,smallSample:a.matches<20}}
function add(a,row,p){a.matches++;a[row.outcome==='win'?'wins':row.outcome==='loss'?'losses':'draws']++;a.rounds+=p.rounds;a.knockouts+=Number(p.hp.some(x=>x===0))}
export function aggregateBalance(rows,filters={mode:'all',difficulty:'all'}){
 const groups=new Map(),usage=new Map(),total=record();let excluded=0;
 for(const row of rows){
  const p=row.payload,difficulty=p?.aiDifficulty;
  if(!p||p.balanceSeason!==SEASON||p.stratosPolicy!==POLICY||!MODES.includes(p.mode)||typeof difficulty!=='string'||p.startingHp!==15||['inactivity','forfeit','disconnect','abandoned'].includes(p.endReason)||!FACTIONS.has(row.faction)||!FACTIONS.has(row.opponent)||!['win','loss','draw'].includes(row.outcome)||!Number.isInteger(p.rounds)||p.rounds<1||p.rounds>5||!Array.isArray(p.hp)||p.hp.length!==2||p.hp.some(x=>!Number.isFinite(x)||x<0)||!Array.isArray(p.roundLog)||(p.roundLog.length!==p.rounds&&!(p.endReason==='reckoning'&&p.hp.some(x=>x===0)&&p.roundLog.length===p.rounds-1))){excluded++;continue}
  if(filters.mode!=='all'&&filters.mode!==p.mode||filters.difficulty!=='all'&&filters.difficulty!==difficulty)continue;
  const key=JSON.stringify([row.faction,row.opponent,p.mode,difficulty,p.playerAlienTier??null,p.alienTier??null,p.customDeck===true]);
  if(!groups.has(key))groups.set(key,{faction:row.faction,opponent:row.opponent,mode:p.mode,difficulty,playerAlienTier:p.playerAlienTier??null,alienTier:p.alienTier??null,customDeck:p.customDeck===true,...record()});
  add(groups.get(key),row,p);add(total,row,p);
  for(const round of p.roundLog){
   const seen=new Map();
   const note=(id,side,event=null)=>{if(!abilities.has(id)||![0,1].includes(side))return;const k=id+':'+side;const old=seen.get(k)??{id,side,activated:false,miss:false,hpDamage:0,pointReduction:0};
    if(event){old.activated ||= !event.miss;old.miss ||= !!event.miss;old.hpDamage+=Number.isFinite(event.damage)?Math.max(0,event.damage):0;old.pointReduction+=Number.isFinite(event.before)&&Number.isFinite(event.after)?Math.max(0,event.before-event.after):0}
    seen.set(k,old);
   };
   if(Array.isArray(round.abilities))round.abilities.forEach((id,side)=>note(id,side));
   for(const e of Array.isArray(round.universalEvents)?round.universalEvents:[])if(e)note(e.kind,e.side,e);
   for(const e of Array.isArray(round.sabotage)?round.sabotage:[])if(e)note('systems-sabotage',e.actor,{miss:!!e.refunded});
   for(const e of Array.isArray(round.reactionEvents)?round.reactionEvents:[])if(e)note(e.kind?.startsWith('reverse-')?'reverse':e.kind,e.side,e);
   for(const event of seen.values()){
    const k=JSON.stringify([row.faction,row.opponent,p.mode,difficulty,event.side,event.id]);
    if(!usage.has(k))usage.set(k,{faction:row.faction,opponent:row.opponent,mode:p.mode,difficulty,side:event.side,ability:event.id,roundUses:0,actorRoundWins:0,activations:0,misses:0,hpDamage:0,pointReduction:0});
    const a=usage.get(k);a.roundUses++;a.activations+=Number(event.activated);a.misses+=Number(event.miss);a.hpDamage+=event.hpDamage;a.pointReduction+=event.pointReduction;
    if(Array.isArray(round.scores)&&round.scores.length===2){
     const margin=round.scores[event.side]-round.scores[1-event.side];a.actorRoundWins+=Number(round.warp?margin<0:margin>0);
    }
   }
  }
 }
 return {season:SEASON,policy:POLICY,filters,excluded,total:summarize(total),matchups:[...groups.values()].map(summarize).sort((a,b)=>b.matches-a.matches||a.faction.localeCompare(b.faction)),abilities:[...usage.values()].sort((a,b)=>b.roundUses-a.roundUses)};
}
export async function loadBalance({base,serviceKey,filters,fetcher=fetch,asOf=new Date().toISOString(),pageSize=250,maxRows=5000}){
 const rows=[];let truncated=false;
 for(let offset=0;offset<=maxRows;offset+=pageSize){
  const limit=Math.min(pageSize,maxRows+1-offset);
  const params=new URLSearchParams({select:'faction,opponent,outcome,payload', 'payload->>balanceSeason':'eq.'+SEASON,'payload->>stratosPolicy':'eq.'+POLICY,received_at:'lte.'+asOf,order:'received_at.asc,user_id.asc,match_id.asc',limit:String(limit),offset:String(offset)});
  if(filters.mode!=='all')params.set('payload->>mode','eq.'+filters.mode);
  if(filters.difficulty!=='all')params.set('payload->>aiDifficulty','eq.'+filters.difficulty);
  const response=await fetcher(base+'/rest/v1/suits_matches?'+params,{headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey},signal:AbortSignal.timeout(7000)});
  if(!response.ok)throw Error('Balance data unavailable');
  const batch=await response.json();if(!Array.isArray(batch))throw Error('Invalid balance data');
  rows.push(...batch);if(rows.length>maxRows){truncated=true;rows.length=maxRows;break}if(batch.length<limit)break;
 }
 return {...aggregateBalance(rows,filters),asOf,truncated};
}
