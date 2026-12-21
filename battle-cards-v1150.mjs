import {collectiveBadge} from './faction-emblems-v1113.mjs';
import {collectibleIdentity,collectibleFinish,ALIEN_COLLECTIBLE_RANKS} from './diamonds-collector-v1165.mjs?v=1200';
const units=Object.freeze({106:['Drone',6,'drone'],108:['Demon',8,'demon'],103:['Queen',3,'queen']});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The original artwork is immutable. Only the old baked lettering is visually
// covered; the official SUITS font, corners and print metadata are real text.
// An exact server-issued physical card must be supplied to show an identity.
// Repeated numeric ranks are not enough to infer which physical copy is in play.
export function alienCard(rank,action='',extra='',card=null,visualFoil=false){
 const unit=units[rank];if(!unit)return null;
 const [name,base,art]=unit,boosted=rank===106&&extra.includes('swarm-boost'),points=boosted?7:base;
 const id=card?.faction==='Alien Collective'&&card.owner_user_id&&card.card_id?collectibleIdentity(rank,card):null;
 const ownedFoil=!!id&&collectibleFinish(rank,card)==='foil',foil=ownedFoil||visualFoil===true||card?.visual_foil===true;
 const attrs=id?' data-collector-faction="Alien Collective" data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" data-collector-position="'+Number(id.position)+'"':'';
 const title=name+', '+points+' points, Alien Collective'+(id?', collector '+id.cardId:'')+(ownedFoil?', holographic foil':'');
 const serial=id?'<span class="collective-serial"><b>'+id.edition+'</b> / Nº '+id.serial+'</span>':'';
 // Both corners use identical rank-and-suit markup. The bottom is rotated
 // as a single group, so the emblem and numeral cannot become misaligned.
 const corner=side=>'<span class="collective-corner collective-corner-'+side+'"><span class="collective-corner-value">'+base+'</span>'+collectiveBadge()+'</span>';
 // Keep the approved art in its original aspect ratio; anchor collector details to the actual card face.
 const standard='./assets/alien-'+art+'-v1055.webp',foilPath='./assets/collective-foil-v1200/'+art+'-foil.webp',artPath=foil?foilPath:standard;
 const footer='<span class="collective-footer">'+(id?'<span class="collective-edition-crown" aria-hidden="true"></span>':'')+'<span class="collective-brand">SUITS</span><span class="collective-faction">COLLECTIVE</span>'+(id?'<span class="collective-position">'+id.position+'/13</span>':'')+'</span>';
 return '<button class="card alien-card collector-collective '+(foil?'collective-foil-appearance ':'')+(ownedFoil?'collective-foil-owned ':'')+esc(extra)+'" '+(action?'data-action="'+esc(action)+'"':'disabled')+attrs+' aria-label="'+title+'"><span class="collective-face" aria-hidden="true"><span class="collective-print collective-print-'+art+'"><img class="alien-face" src="'+artPath+'" data-collective-standard="'+standard+'" data-collective-foil="'+foilPath+'" data-collective-art="'+art+'" alt="" draggable="false"><span class="collective-old-rank-mask"></span><span class="collective-old-title-mask"></span></span>'+corner('top')+corner('bottom')+serial+'<span class="collective-unit collective-unit-'+art+'">'+name.toUpperCase()+'</span>'+footer+'</span>'+(boosted?'<span class="swarm-points">7</span>':'')+(extra.includes('swarm-blocked')?'<span class="swarm-lock">BLOCKED</span>':'')+'</button>';
}

// The engine still stores repeated combat ranks, not physical serials. Only
// the single Queen can resolve an exact card from the equipped snapshot.
// Display foil on duplicates only if EVERY physical slot for this rank is
// authenticated and foil. Never manufacture an identifier for a duplicate.
export function collectiveMatchAppearance(rank,cards){
 const expected=ALIEN_COLLECTIBLE_RANKS['Alien Collective'].filter(r=>r===rank).length;
 if(!expected||!Array.isArray(cards))return null;
 const matching=cards.filter(c=>c.faction==='Alien Collective'&&c.owner_user_id&&c.card_id&&collectibleIdentity(rank,c));
 const distinct=new Set(matching.map(c=>c.card_position));
 if(matching.length!==expected||distinct.size!==expected||new Set(matching.map(c=>c.owner_user_id)).size!==1)return null;
 if(expected===1)return matching[0];
 return matching.every(c=>collectibleFinish(rank,c)==='foil')?{faction:'Alien Collective',visual_foil:true}:null;
}
