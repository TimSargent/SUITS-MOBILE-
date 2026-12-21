import {collectiveBadge} from './faction-emblems-v1113.mjs';
import {collectibleIdentity} from './diamonds-collector-v1165.mjs?v=1199';
const units=Object.freeze({106:['Drone',6,'drone'],108:['Demon',8,'demon'],103:['Queen',3,'queen']});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The original artwork is immutable. Only the old baked lettering is visually
// covered; the official SUITS font, corners and print metadata are real text.
// An exact server-issued physical card must be supplied to show an identity.
// Repeated numeric ranks are not enough to infer which physical copy is in play.
export function alienCard(rank,action='',extra='',card=null){
 const unit=units[rank];if(!unit)return null;
 const [name,base,art]=unit,boosted=rank===106&&extra.includes('swarm-boost'),points=boosted?7:base;
 const id=card?.faction==='Alien Collective'&&card.owner_user_id&&card.card_id?collectibleIdentity(rank,card):null;
 const attrs=id?' data-collector-faction="Alien Collective" data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" data-collector-position="'+Number(id.position)+'"':'';
 const title=name+', '+points+' points, Alien Collective'+(id?', collector '+id.cardId:'');
 const serial=id?'<span class="collective-serial"><b>'+id.edition+'</b> / Nº '+id.serial+'</span>':'';
 // Both corners use identical rank-and-suit markup. The bottom is rotated
 // as a single group, so the emblem and numeral cannot become misaligned.
 const corner=side=>'<span class="collective-corner collective-corner-'+side+'"><span class="collective-corner-value">'+base+'</span>'+collectiveBadge()+'</span>';
 // Preserve the Queen's source frame at full size, and scale only her illustration.
 const artPath='./assets/alien-'+art+'-v1055.webp';
 const frame=art==='queen'?'<img class="collective-original-frame" src="'+artPath+'" alt="" draggable="false"><span class="collective-queen-art-window"></span>':'';
 const footer='<span class="collective-footer">'+(id?'<span class="collective-edition-crown" aria-hidden="true"></span>':'')+'<span class="collective-brand">SUITS</span><span class="collective-faction">COLLECTIVE</span>'+(id?'<span class="collective-position">'+id.position+'/13</span>':'')+'</span>';
 return '<button class="card alien-card collector-collective '+esc(extra)+'" '+(action?'data-action="'+esc(action)+'"':'disabled')+attrs+' aria-label="'+title+'"><span class="collective-face" aria-hidden="true"><span class="collective-print'+(art==='queen'?' collective-print-queen':'')+'">'+frame+'<img class="alien-face" src="'+artPath+'" alt="" draggable="false"><span class="collective-old-rank-mask"></span><span class="collective-old-title-mask"></span>'+corner('top')+corner('bottom')+''+serial+'<span class="collective-unit collective-unit-'+art+'">'+name.toUpperCase()+'</span>'+footer+'</span></span>'+(boosted?'<span class="swarm-points">7</span>':'')+(extra.includes('swarm-blocked')?'<span class="swarm-lock">BLOCKED</span>':'')+'</button>';
}
