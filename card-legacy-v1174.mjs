// Card Legacy reads immutable card-ID records; no client-generated competitive counters.
const names={infiltration:'Infiltration',zombify:'Zombify','illegal-upgrade':'Illegal Upgrade',symbiosis:'Symbiosis',mutation:'Mutation',overclock:'Overclock','undying-roots':'Undying Roots',advanced:'Advanced Recon',recall:'Veteran Recall',retreat:'Tactical Retreat'};
export const abilityName=id=>names[id]||String(id||'').split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
export const count=v=>Number.isFinite(Number(v))?Math.max(0,Math.floor(Number(v))):0;
export function legacySummary(stats={}){
 const abilities=(Array.isArray(stats.abilities)?stats.abilities:[]).filter(a=>typeof a?.ability==='string'&&count(a.uses)>0).map(a=>({ability:a.ability,uses:count(a.uses)})).sort((a,b)=>b.uses-a.uses||a.ability.localeCompare(b.ability));
 const wins=count(stats.wins),losses=count(stats.losses),draws=count(stats.draws),matches=count(stats.matches);
 return {...stats,abilities,signature:abilities[0]||null,winRate:matches?Math.round(100*wins/matches):null,wins,losses,draws,matches};
}
const el=(tag,cls='',txt='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=='')n.textContent=String(txt);return n};
const date=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'Date unavailable'};
const modes={career:'Career',competitive:'Competitive',practice:'Practice',warfare:'Warfare',tables:'Tables'};
function line(parent,label,value){const r=el('div','legacy-line');r.append(el('span','',label),el('b','',value));parent.append(r)}
function stat(parent,label,value){const cell=el('div','legacy-stat');cell.append(el('small','',label),el('strong','',value));parent.append(cell)}
export function renderCardLegacy(container,history,data,provenanceTarget=null){
 if(!data?.stats||typeof data.stats.pvp!=='object'||typeof data.stats.solo!=='object')throw Error('Legacy unavailable');
 container.replaceChildren();history.replaceChildren();provenanceTarget?.replaceChildren();
 const section=el('section','card-legacy');if(!provenanceTarget)section.append(el('h4','legacy-title','CARD LEGACY'));
 const total=el('div','legacy-total');total.append(el('strong','',count(data.knownDeployments)),el('span','','Lifetime recorded deployments'));section.append(total);
 const tabs=el('div','legacy-tabs'),pvp=el('button','','PvP'),solo=el('button','','Solo / AI');pvp.type=solo.type='button';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Card record category');tabs.append(pvp,solo);
 const body=el('div','legacy-record');section.append(tabs,body);
 const show=key=>{
  for(const [button,k] of [[pvp,'pvp'],[solo,'solo']])button.setAttribute('aria-pressed',String(key===k));
  const summary=legacySummary(data.stats[key]);body.replaceChildren();
  body.append(el('p','legacy-source',key==='pvp'?'Server-recorded completed Warfare / Tables matches':'Client-recorded completed Career / Competitive / Practice matches'));
  const grid=el('div','legacy-grid');
  for(const [name,value] of [['Deployments',count(summary.deployments)],['Matches',summary.matches],['Victories',summary.wins],['Defeats',summary.losses],['Draws',summary.draws],['Win rate',summary.winRate===null?'—':summary.winRate+'%'],['Round finishers',count(summary.roundFinishers)],['Final blows',count(summary.finalBlows)],['Combo completions',count(summary.combosCompleted)],['Comeback rounds',count(summary.comebackWins)],['Base combat value',count(summary.combatValue)]])stat(grid,name,value);
  body.append(grid);
  const signature=el('div','legacy-signature');signature.append(el('small','','Signature ability'),el('b','',summary.signature?abilityName(summary.signature.ability):'Not earned yet'));
  if(summary.signature)signature.append(el('span','',summary.signature.uses+' recorded use'+(summary.signature.uses===1?'':'s')));
  if(summary.signature||!provenanceTarget)body.append(signature);
  if(summary.abilities.length){const details=el('details','legacy-abilities');details.append(el('summary','','Special ability history'));for(const a of summary.abilities)line(details,abilityName(a.ability),a.uses);body.append(details)}
 };
 pvp.onclick=()=>show('pvp');solo.onclick=()=>show('solo');
 show(count(data.stats.pvp.matches)||!count(data.stats.solo.matches)?'pvp':'solo');
 container.append(section);
 const ownership=Array.isArray(data.provenance)?data.provenance:[];
 if(ownership.length){
  const provenance=el('section','legacy-provenance');if(!provenanceTarget)provenance.append(el('h4','legacy-title','PROVENANCE'));
  line(provenance,'Original owner',ownership.find(x=>x.kind==='issued')?.owner||'Not recorded');
  line(provenance,'Current owner',data.currentOwner||'Not recorded');
  if(ownership.some(x=>x.kind!=='issued')){const list=el('details','legacy-abilities');list.append(el('summary','','Ownership history'));for(const e of ownership)line(list,e.kind==='issued'?'Issued':e.kind==='retired'?'Retired':'Transferred',String(e.owner||'No owner')+' · '+date(e.at));provenance.append(list)}
  if(!provenanceTarget)line(provenance,'Tournament record','Not tracked yet');(provenanceTarget||container).append(provenance);
 }
 const milestones=Array.isArray(data.milestones)?data.milestones:[];
 if(milestones.length){
  history.append(el('small','card-inspect-history-caption','Recent card milestones'));
  for(const m of milestones){
   const names=[...(m.final_blow?['Final blow']:m.round_finisher?['Round finisher']:[]),...(m.combo_completed?['Combo completed']:[]),...(m.comeback_win?['Comeback round']:[]),...(m.abilities||[]).map(abilityName)];
   if(!names.length)continue;
   const entry=el('div','card-inspect-history-event');entry.append(el('b','',names.join(' · ')),el('small','',(modes[m.mode]||'Match')+' · Round '+m.round_no+' · '+date(m.recorded_at)));history.append(entry);
  }
 }else history.append(el('p','','No card milestones recorded yet.'));
 const observed=Array.isArray(data.observedRecent)?data.observedRecent:[];
 if(observed.length){const details=el('details','legacy-abilities');details.append(el('summary','','Recent deployment observations'));for(const m of observed)line(details,(modes[m.mode]||'Match')+' · Round '+m.round_no,date(m.recorded_at));history.append(details)}
 history.append(el('small','card-inspect-history-caption','Lifetime total includes earlier client observations; competitive achievements are kept separate from solo play.'));
}

// Solo receipts are client observations, never PvP evidence. Preserve printed rank of
// tagged own-card deployments for the existing sanitized replay format.
export function normalizeSoloLegacyReceipt(receipt){
 const factions=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline','Mimics','Vanguard'];
 if(!Array.isArray(receipt?.events))return receipt;
 return {...receipt,events:receipt.events.map(e=>{
  if(e?.kind!=='deploy'||!Number.isSafeInteger(e.rank)||e.rank>-1000000)return e;
  const n=-e.rank-1000000,rest=n%32000,rank=Math.floor(rest/32),origin=factions[Math.floor(rest%32/4)],flags=rest%4;
  if(rank<2||rank>14||origin!==receipt.factions?.[e.side])return e;
  return {...e,rank,...(flags&2?{ability:'zombify'}:flags&1?{ability:'illegal-upgrade'}:{})};
 })};
}
