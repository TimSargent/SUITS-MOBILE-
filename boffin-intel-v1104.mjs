import {label,value} from './engine-v1092.mjs';
const titles={surveil:'Surveillance',analysis:'Data Analysis',advanced:'Advanced Recon'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function intelRows(p){
 if(p?.faction!=='Boffin'||!titles[p.ability])return [];
 const remaining=[...(p.revealed||[])];return (p.intelInitial??p.revealed??[]).map(rank=>{const i=remaining.indexOf(rank);if(i>=0){remaining.splice(i,1);return {rank,used:false}}return {rank,used:true}});
}
export function intelAdvice(p,ranked=false){
 const known=intelRows(p).filter(x=>!x.used);
 if(!known.length)return '';
 const high=known.reduce((a,b)=>value(b.rank)>value(a.rank)?b:a);
 return known.length+' revealed · '+label(high.rank)+' ('+value(high.rank)+' pts)'+(ranked?'':'. Plan for that deployment.');
}
export function intelRail(p){
 if(p?.faction!=='Boffin'||!titles[p.ability])return '<span>ENGAGEMENT</span>';
 const rows=intelRows(p);
 return '<div class="boffin-intel v114-intel" role="group" aria-label="'+titles[p.ability]+' intelligence"><b>◉ '+titles[p.ability]+'</b><div class="v11-intel-chips">'+rows.map(x=>'<span class="'+(x.used?'intel-used':'intel-known')+'" title="'+esc(label(x.rank))+(x.used?' · no longer in hand':' · revealed in hand')+'">'+esc(label(x.rank))+(x.used?' ✓':'')+'</span>').join('')+'</div>'+(!rows.length?'<small>No cards available</small>':'')+'</div>';
}
const seen=new WeakMap(),active=new WeakMap();
// Non-interactive toast: no extra clock time, no gameplay mutation, no hidden enemy hand access.
export function showIntel(root,key,p,enemyFaction,renderCard,allowMotion=true){
 const rows=intelRows(p),existing=active.get(root);
 if(existing&&existing.key!==key){existing.el.remove();active.delete(root)}
 if(!key||!rows.length||seen.get(root)===key)return;
 seen.set(root,key);
 const el=document.createElement('div');el.className='v114-intel-toast'+(allowMotion?'':' static');el.setAttribute('role','status');el.setAttribute('aria-label',titles[p.ability]+' activated. '+rows.map(x=>label(x.rank)).join(', '));
 el.innerHTML='<small>◉ INTELLIGENCE ACQUIRED</small><strong>'+titles[p.ability]+' activated</strong><div class="v114-intel-cards">'+rows.map(x=>'<div class="v114-intel-card'+(x.used?' used':'')+'">'+renderCard(x.rank,enemyFaction)+(x.used?'<small>Used</small>':'')+'</div>').join('')+'</div><p>Revealed cards stay in the intelligence strip.</p>';
 root.append(el);active.set(root,{key,el});setTimeout(()=>{el.remove();if(active.get(root)?.el===el)active.delete(root)},1800);
}
// Preserve the existing toast during repaint so polling does not cut its animation short.
export function retainIntelToast(root,template){const el=active.get(root)?.el;if(el?.isConnected)template.content.append(el)}
