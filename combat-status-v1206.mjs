// The public status rail reads effects, never command choices or hidden targets.
import {printed} from './universal-abilities-v1155.mjs';
import {DRONE} from './engine-v1109.mjs';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function publicAbilityStatuses(s,{abilityName=(_,id)=>id}={}){
 if(!s?.players)return [];
 const result=s.result?.round===s.round&&['resolve','end'].includes(s.phase)?s.result:null;
 const inCombat=['prepare','play'].includes(s.phase);
 const out=[];
 const add=(side,id,title,detail)=>out.push({side,id,title,detail});
 // Warp World is explicitly public before combat.
 if(result?.warp||inCombat&&s.players.some(p=>p.ability==='warp-world'))
  add(null,'warp-world',result?'WARP WORLD RESOLVED':'WARP WORLD ACTIVE','LOWEST SCORE WINS');
 for(const [i,p] of s.players.entries()){
  const side=i?'ENEMY':'YOUR',id=result?.abilities?.[i]??p.ability;
  const remaining=p.ghostRemaining??0;
  if(result?.ghostBonus?.[i]>0)add(i,'ghost',side+' GHOST',s.phase==='end'||remaining===0?'+2 SCORE · RESOLVED':'+2 SCORE · '+remaining+' FUTURE ENGAGEMENT'+(remaining===1?'':'S'));
  else if(s.phase!=='end'&&remaining>0)add(i,'ghost',side+' GHOST ACTIVE','+2 SCORE · '+remaining+' ENGAGEMENT'+(remaining===1?'':'S')+' LEFT');
  if(!inCombat&&!result)continue;
  if(inCombat&&['overclock','mutation'].includes(id)&&p.played.includes(p.target))add(i,id,side+' '+abilityName(p,id).toUpperCase()+' ACTIVE','+'+(id==='overclock'?4:2)+' SCORE');
  if(inCombat&&id==='swarm-ascendancy'&&p.played.some(r=>printed(r)===DRONE))add(i,id,side+' SWARM ASCENDANCY ACTIVE','DRONES · 7 POINTS');
  if(inCombat&&id==='full-offensive'&&p.played.length>3)add(i,id,side+' FULL OFFENSIVE ACTIVE',(p.offensiveLength??5)+'-CARD STRAIGHT');
  if(inCombat&&p.allInCards?.length)add(i,'all-in',side+' ALL IN ACTIVE','+15 POSSIBLE SCORE');
  if(inCombat&&p.shareTheWealth?.drawn?.length)add(i,'share-the-wealth',side+' HAND · SHARE THE WEALTH ACTIVE',p.shareTheWealth.drawn.length+' EXTRA CARDS DRAWN');
  if(result){
   const gain=(result.details?.[i]?.upgrade??0)-(result.ghostBonus?.[i]??0);
   if(id&&gain>0)add(i,id,side+' '+abilityName(p,id).toUpperCase()+' RESOLVED','+'+gain+' SCORE');
   if(result.blocked?.[i]>0)add(i,'blocked',side+' DAMAGE PROTECTION','−'+result.blocked[i]+' DAMAGE');
  }
 }
 // Actual public removals, swaps, reactions and sacrifices. One-shot effects
 // say resolved, not active, and disappear when the round changes.
 if(inCombat||result){
  const prefix=i=>i?'ENEMY ':'YOUR ';
  for(const e of s.reconLog??[])add(e.side,'advanced',prefix(e.side)+' ADVANCED RECON','RESOLVED');
  for(const e of s.sabotageLog??[])if(!e.refunded)add(e.actor,'systems-sabotage',prefix(e.actor)+' SYSTEMS SABOTAGE','RESOLVED');
  for(const e of s.undyingRootsLog??[])if(!e.refunded)add(e.side,'undying-roots',prefix(e.side)+' UNDYING ROOTS','RESOLVED');
  for(const e of s.verdDiscardLog??[])if(!e.refunded)add(e.side,e.ability,prefix(e.side)+abilityName(s.players[e.side],e.ability).toUpperCase(),'RESOLVED');
  for(const e of s.aftonEvents??[])if(['assassin','countermeasure'].includes(e.type))add(e.side,e.type,prefix(e.side)+e.type.toUpperCase(),'RESOLVED');
  for(const e of s.reactionEvents??[])if(e.kind==='reverse-hp'||e.kind==='reverse-card')add(e.side,'reverse',prefix(e.side)+' REVERSE',e.kind==='reverse-hp'&&!result?'HP DAMAGE AT RESOLUTION':'RESOLVED');
 }
 return out.filter((x,i)=>out.findIndex(y=>x.side===y.side&&x.id===y.id)===i);
}
export function statusMarkup(s,opts){
 const rows=publicAbilityStatuses(s,opts);
 const warp=rows.find(x=>x.id==='warp-world'),other=rows.filter(x=>x.id!=='warp-world');
 return (warp?'<p class="warp-banner" role="status">'+escape(warp.title)+' · '+escape(warp.detail)+'</p>':'')+
 (other.length?'<div class="cp-status-rail" role="status" aria-label="Public CP ability status">'+other.map(x=>'<div class="cp-status-banner" data-tone="'+(x.side===0?'own':'enemy')+'"><b>'+escape(x.title)+'</b><span>'+escape(x.detail)+'</span></div>').join('')+'</div>':'');
}

// The player-facing advisor sees only public info. STRATOS' private opponent
// selection may still be used internally to play the enemy's own turns.
export function publicEnemyForAdvice(s){
 const p=s.players[1],id=p.ability;
 const visible=id==='warp-world'||id==='swarm-ascendancy'&&p.played.some(r=>printed(r)===DRONE)||id==='full-offensive'&&p.played.length>3;
 return {faction:p.faction,played:[...p.played],life:p.life,cp:p.cp,handCount:p.hand.length,
  ability:visible?id:null,offensiveLength:visible&&id==='full-offensive'?p.offensiveLength:undefined,
  fieldValues:{...p.fieldValues},universalHalf:[...(p.universalHalf??[])],alienTier:p.alienTier,biomass:p.biomass,lossStreak:p.lossStreak,
  counterUsed:p.counterUsed,cancelledQueen:p.cancelledQueen,cancelledDrone:p.cancelledDrone,
  singularityCancelled:p.singularityCancelled,signatureRanks:p.signatureRanks?[...p.signatureRanks]:undefined};
}
