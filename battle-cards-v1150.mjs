import {collectiveBadge} from './faction-emblems-v1113.mjs';
const units=Object.freeze({106:['Drone',6,'drone'],108:['Demon',8,'demon'],103:['Queen',3,'queen']});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The Career alien card renderer, shared by all combat modes.
export function alienCard(rank,action='',extra=''){
 const unit=units[rank];if(!unit)return null;
 const [name,base,art]=unit,boosted=rank===106&&extra.includes('swarm-boost'),points=boosted?7:base;
 return '<button class="card alien-card '+esc(extra)+'" '+(action?'data-action="'+esc(action)+'"':'disabled')+' aria-label="'+name+', '+points+' points, Alien Collective"><img class="alien-face" src="./assets/alien-'+art+'-v1055.webp" alt="'+name+' · '+points+'" draggable="false">'+collectiveBadge()+(boosted?'<span class="swarm-points">7</span>':'')+(extra.includes('swarm-blocked')?'<span class="swarm-lock">BLOCKED</span>':'')+'</button>';
}
