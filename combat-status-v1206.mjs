// Unified public status presentation, shared across the three battle views.
import {printed} from './universal-abilities-v1155.mjs';
import {duelAbilityStatuses} from './cp-status-model-v1207.mjs?v=1208';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function publicAbilityStatuses(s){return duelAbilityStatuses(s,0)}
export function statusRowsMarkup(rows,{opponentName,fresh=new Set()}={}){
 const warp=rows.find(x=>x.id==='warp-world'),other=rows.filter(x=>x.id!=='warp-world');
 const active=other.filter(x=>x.state==='active'),completed=other.filter(x=>x.state!=='active').reverse();
 const title=x=>opponentName&&x.side===1&&x.actor!=null?opponentName(x.actor).toUpperCase()+' · '+x.title.replace(/^ENEMY /,''):x.title;
 const chip=x=>'<div class="cp-status-banner" data-ability="'+escape(x.id)+'" data-state="'+escape(x.state)+'" data-fresh="'+(fresh.has(statusKey(x))?'true':'false')+'" data-tone="'+(x.side===0?'own':'enemy')+'"><b>'+escape(title(x))+'</b><span>'+escape(x.detail)+'</span></div>';
 // A single swipeable strip, active effects first, completed effects grouped
 // newest-first. No new vertical rows regardless of how many effects resolve.
 return (warp?'<p class="warp-banner" role="status" data-fresh="'+(fresh.has(statusKey(warp))?'true':'false')+'">'+escape(warp.title)+' · '+escape(warp.detail)+'</p>':'')+
 (other.length?'<div class="cp-status-rail" role="region" aria-live="polite" tabindex="0" aria-label="Public CP ability status — scroll horizontally for all effects">'+active.map(chip).join('')+(completed.length?'<div class="cp-status-completed" role="group" aria-label="Completed CP effects">'+completed.map(chip).join('')+'</div>':'')+'</div>':'');
}
export function statusMarkup(s){return statusRowsMarkup(publicAbilityStatuses(s))}
// The player-facing advisor sees only public info.
export function publicEnemyForAdvice(s){
 const p=s.players[1],id=p.ability;
 const visible=id==='warp-world'||id==='swarm-ascendancy'&&p.played.some(r=>printed(r)===106)||id==='full-offensive'&&p.played.length>3;
 return {faction:p.faction,played:[...p.played],life:p.life,cp:p.cp,handCount:p.hand.length,
  ability:visible?id:null,offensiveLength:visible&&id==='full-offensive'?p.offensiveLength:undefined,
  fieldValues:{...p.fieldValues},universalHalf:[...(p.universalHalf??[])],alienTier:p.alienTier,biomass:p.biomass,lossStreak:p.lossStreak,
  counterUsed:p.counterUsed,cancelledQueen:p.cancelledQueen,cancelledDrone:p.cancelledDrone,
  singularityCancelled:p.singularityCancelled,signatureRanks:p.signatureRanks?[...p.signatureRanks]:undefined};
}

const statusKey=x=>JSON.stringify([x.actor,x.id,x.state,x.detail]);
export function createStatusTracker(){
 let match=null,round=null,seen=new Set();
 return (id,r,rows)=>{
  if(match!==id||round!==r){match=id;round=r;seen=new Set()}
  const fresh=new Set(rows.map(statusKey).filter(x=>!seen.has(x)));
  for(const key of fresh)seen.add(key);
  return fresh;
 };
}
