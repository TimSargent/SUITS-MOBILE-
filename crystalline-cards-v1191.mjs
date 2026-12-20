import {raceCard as originalRaceCard} from './race-card-v1112.mjs';
import {isCrystalCard,resetGrowth,specialValue,growth} from './new-races-v1109.mjs';

const assets='./assets/crystalline-first-edition-v1191/';
const baseValues=new Set([7,8,10,12]);
export function crystallineArtwork(rank){
 if(!isCrystalCard(rank))return null;
 const base=specialValue(resetGrowth(rank));
 if(!baseValues.has(base))return null;
 // The visible rank determines the evolution tier. Odd values keep the lower
 // approved form; the Colossus is the final form, including ranks above 12.
 const value=specialValue(rank),form=value>=12?12:value>=10?10:value>=8?8:7;
 return Object.freeze({base,form,standard:assets+form+'.webp',foil:assets+form+'-foil.webp',animated:assets+form+'-animated.webp'});
}
// Art evolves with its displayed growth value, without changing the underlying card or score.
// Foil is an inspector-only visual preview until alien inventory issuance is supported.
export function raceCard(rank,action='',extra='',position=null){
 const original=originalRaceCard(rank,action,extra),art=crystallineArtwork(rank);
 if(!art)return original;
 const value=specialValue(rank),g=growth(rank),pos=Number.isInteger(position)&&position>=1&&position<=13?'<span class="crystal-position">'+String(position).padStart(2,'0')+'/13</span>':'';
 return original.replace('class="card ','class="card crystalline-illustrated ')
 .replace(' aria-label=', ' data-crystal-rank="'+rank+'" aria-label=')
 .replace('</button>','<span class="crystal-face" aria-hidden="true"><img src="'+art.standard+'" data-crystal-standard="'+art.standard+'" data-crystal-foil="'+art.foil+'" data-crystal-animated="'+art.animated+'" alt="" draggable="false"><span class="crystal-index crystal-index-top">'+value+'</span><span class="crystal-index crystal-index-bottom">'+value+'</span>'+(g?'<span class="crystal-growth">GROWTH +'+g+'</span>':'')+pos+'</span></button>');
}

// The former form is only meaningful when this growth step crosses an art tier.
// A 12 growing to 14 still receives its numeric growth badge, but is already a Colossus.
export function crystallineMorphFrom(rank){
 const current=crystallineArtwork(rank);
 if(!current||!growth(rank))return null;
 const former=crystallineArtwork(rank-1);
 return former&&former.form!==current.form?former.standard:null;
}
const morphStates=new WeakMap();
const MORPH_MS=760;
// A stable battle root owns the once-per-round record, even if rendering replaces
// every hand button. Only the player's actual hand is passed; no enemy/foil previews.
export function animateCrystallineGrowth(root,hand,{matchId,round,motion=true}={}){
 if(!root||!hand||!matchId||!Number.isInteger(round))return;
 let state=morphStates.get(root);
 if(!state||state.matchId!==matchId||state.round!==round){
  state={matchId,round,started:new Map()};morphStates.set(root,state);
 }
 const counts=new Map();
 for(const card of hand.querySelectorAll('.crystalline-illustrated[data-crystal-rank]')){
  const rank=Number(card.dataset.crystalRank),index=(counts.get(rank)||0)+1;
  counts.set(rank,index);const key=rank+':'+index,from=crystallineMorphFrom(rank);
  if(!from)continue;
  const now=globalThis.performance?.now?.()??Date.now();
  const allowed=motion&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if(!state.started.has(key))state.started.set(key,allowed?now:null);
  const start=state.started.get(key);
  if(!allowed||start===null)continue;
  const elapsed=Math.max(0,now-start);
  if(elapsed>=MORPH_MS)continue;
  const face=card.querySelector('.crystal-face');
  if(!face||face.querySelector('.crystal-morph-layer'))continue;
  // The new standard artwork is already in place; the old one separates into
  // three facets with a neutral refractive glint. Rank and growth sit above it.
  const layer=card.ownerDocument.createElement('span');layer.className='crystal-morph-layer';layer.setAttribute('aria-hidden','true');layer.style.setProperty('--crystal-morph-delay',-elapsed+'ms');
  for(const name of ['left','right','lower']){
   const shard=card.ownerDocument.createElement('img');shard.src=from;shard.alt='';shard.draggable=false;shard.className='crystal-morph-shard crystal-morph-'+name;layer.append(shard);
  }
  const shine=card.ownerDocument.createElement('span');shine.className='crystal-morph-shine';layer.append(shine);face.append(layer);
  // Cleanup is independent of focus, game events, or further draws.
  globalThis.setTimeout(()=>layer.remove(),MORPH_MS-elapsed+80);
 }
}
