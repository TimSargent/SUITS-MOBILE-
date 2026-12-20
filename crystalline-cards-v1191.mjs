import {raceCard as originalRaceCard} from './race-card-v1112.mjs';
import {isCrystalCard,resetGrowth,specialValue,growth} from './new-races-v1109.mjs';

const assets='./assets/crystalline-first-edition-v1191/';
const baseValues=new Set([7,8,10,12]);
export function crystallineArtwork(rank){
 if(!isCrystalCard(rank))return null;
 const base=specialValue(resetGrowth(rank));
 return baseValues.has(base)?Object.freeze({base,standard:assets+base+'.webp',foil:assets+base+'-foil.webp',animated:assets+base+'-animated.webp'}):null;
}
// The artwork belongs to the printed base card, never to its transient upgraded value.
// Foil is an inspector-only visual preview until alien inventory issuance is supported.
export function raceCard(rank,action='',extra='',position=null){
 const original=originalRaceCard(rank,action,extra),art=crystallineArtwork(rank);
 if(!art)return original;
 const value=specialValue(rank),g=growth(rank),pos=Number.isInteger(position)&&position>=1&&position<=13?'<span class="crystal-position">'+String(position).padStart(2,'0')+'/13</span>':'';
 return original.replace('class="card ','class="card crystalline-illustrated ')
 .replace('</button>','<span class="crystal-face" aria-hidden="true"><img src="'+art.standard+'" data-crystal-standard="'+art.standard+'" data-crystal-foil="'+art.foil+'" data-crystal-animated="'+art.animated+'" alt="" draggable="false"><span class="crystal-index crystal-index-top">'+value+'</span><span class="crystal-index crystal-index-bottom">'+value+'</span>'+(g?'<span class="crystal-growth">GROWTH +'+g+'</span>':'')+pos+'</span></button>');
}
