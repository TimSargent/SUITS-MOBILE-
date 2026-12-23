import {value,DRONE,SWARM} from './suits-core.mjs';
// Presentation only: render existing public combat events, never alter scoring.
export function mimicEventsFor(s){return s?.mimicEvents??(s?.result?.round===s?.round?s.result?.mimicEvents:[])??[];}
export function mimicCardEffect(s,side,slot){
 const p=s?.players?.[side],rank=p?.played?.[slot];if(rank==null)return null;
 const raw=p.fieldValues?.[slot]??(p.universalHalf?.includes(slot)?value(rank)+Number((p.swarmActive||p.ability===SWARM)&&rank===DRONE):null);
 const v=p.universalHalf?.includes(slot)&&raw!=null?Math.floor(raw/2):raw;
 if(rank===304&&p.pendingCopies?.includes(slot)&&v==null&&s.phase==='play')return {label:'AWAITING COPY',value:null,kind:'pending'};
 if(v==null||!Number.isFinite(v))return null;
 const ev=mimicEventsFor(s),source=[...ev].reverse().find(x=>x.side===side&&x.slot===slot&&x.value===v&&((rank===304&&x.type==='copy')||(rank===308&&x.type==='exchange')));
 if(source)return {label:source.type==='copy'?'COPIED':'EXCHANGED',value:v,kind:source.type};
 const target=[...ev].reverse().find(x=>x.type==='exchange'&&x.side===1-side&&x.enemySlot===slot&&v===8);
 if(target)return {label:'EXCHANGED',value:v,kind:'exchange'};
 // Online views include an effective value for every deployed card, even
 // when no effect occurred. Never label a normal face (or natural growth) altered.
 const expected=value(rank)+Number((p.swarmActive||p.ability===SWARM)&&rank===DRONE);
 return v===expected?null:{label:'ALTERED',value:v,kind:'changed'};
}
export function mimicOverlay(markup,s,side,slot){
 const fx=mimicCardEffect(s,side,slot);if(!fx)return markup;
 const title=fx.value==null?'Waiting for opponent’s second deployment':fx.label+' · '+fx.value+' points';
 return markup.replace('class="card ','class="card mimic-effect mimic-'+fx.kind+' ').replace('</button>','<span class="mimic-effect-tag" title="'+title+'">'+fx.label+(fx.value==null?'':' · <strong>'+fx.value+'</strong>')+'</span>'+(fx.value==null?'':'<span class="effective-combat-value" aria-label="Effective combat value '+fx.value+'"><strong>'+fx.value+'</strong><small>PTS</small></span>')+'</button>');
}
export function mimicNotice(events,me=0){return (events||[]).filter(x=>['copy','exchange'].includes(x.type)&&Number.isFinite(x.value)&&(x.side===0||x.side===1)).map(x=>'<div class="mimic-notice"><b>◈ '+(x.type==='copy'?'MIMIC COPY':'MIMIC EXCHANGE')+'</b><span>'+ (x.side===me?'Your':'Enemy')+(x.type==='copy'?' 4 copied the opponent’s second deployment · 4 → '+x.value+' pts.':' 8 exchanged values with the opponent’s last deployed card · 8 → '+x.value+' pts; target → 8 pts.')+'</span></div>').join('');}
export function mimicPulse(root,seen,key,events){if(!root||!seen)return;let fresh=false;for(const [i,x] of (events||[]).entries()){const id=key+':'+i+':'+x.type+':'+x.side+':'+x.slot+':'+x.value;if(!seen.has(id)){fresh=true;seen.add(id);}}if(seen.size>256){const keep=[...seen].slice(-64);seen.clear();keep.forEach(x=>seen.add(x));}if(fresh)root.querySelectorAll('.mimic-effect:not(.mimic-pending),.mimic-notice:last-child').forEach(el=>{el.classList.remove('mimic-flash');void el.offsetWidth;el.classList.add('mimic-flash');});}
