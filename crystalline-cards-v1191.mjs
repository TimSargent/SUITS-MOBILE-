import {printOverlay} from './card-print-v1201.mjs';
import {collectibleIdentity} from './diamonds-collector-v1165.mjs?v=1200';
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
export function raceCard(rank,action='',extra='',position=null,card=null){
 const original=originalRaceCard(rank,action,extra),art=crystallineArtwork(rank);
 if(!art)return original;
 const value=specialValue(rank),g=growth(rank),id=card?.owner_user_id&&card.card_id&&card.faction==='Crystalline'?collectibleIdentity(rank,card):null;
 return original.replace('class="card ','class="card crystalline-illustrated ')
 .replace(' aria-label=', ' data-crystal-rank="'+rank+'"'+(id?' data-collector-faction="Crystalline" data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" data-collector-position="'+Number(id.position)+'"':'')+' aria-label=')
 .replace('</button>','<span class="crystal-face" aria-hidden="true"><img src="'+art.standard+'" data-crystal-standard="'+art.standard+'" data-crystal-foil="'+art.foil+'" data-crystal-animated="'+art.animated+'" alt="" draggable="false">'+(g?'<span class="crystal-growth">GROWTH +'+g+'</span>':'')+'</span>'+printOverlay(value,'Crystalline',id,{position})+'</button>');
}

// The former form is only meaningful when this growth step crosses an art tier.
// A 12 growing to 14 still receives its numeric growth badge, but is already a Colossus.
export function crystallineMorphFrom(rank){
 const current=crystallineArtwork(rank);
 if(!current||!growth(rank))return null;
 const former=crystallineArtwork(rank-1);
 return former&&former.form!==current.form?former.standard:null;
}
// The approved stop-motion exposures are packed into 5 × 5 tile sheets.
export function crystallineGrowthAtlas(rank){
 const current=crystallineArtwork(rank),former=growth(rank)?crystallineArtwork(rank-1):null;
 if(!current||!former||former.form===current.form)return null;
 return assets+'growth-'+former.form+'-'+current.form+'-v1194.webp';
}
const morphStates=new WeakMap();
const MORPH_MS=25*1000/30;
const atlasImages=new Map();
function loadAtlas(url){
 if(typeof globalThis.Image!=='function')return true;
 let img=atlasImages.get(url);
 if(!img){img=new Image();img.decoding='async';img.src=url;atlasImages.set(url,img)}
 return img.complete&&img.naturalWidth>0;
}
function prewarmAtlases(){
 for(const pair of ['7-8','8-10','10-12'])loadAtlas(assets+'growth-'+pair+'-v1194.webp');
}
// Render the live rank and badge on top of the image. Match state, serials,
// action targets, foil entitlement and damage values are untouched.
export function animateCrystallineGrowth(root,hand,{matchId,round,motion=true}={}){
 if(!root||!hand||!matchId||!Number.isInteger(round))return;
 let state=morphStates.get(root);
 if(!state||state.matchId!==matchId||state.round!==round){
  state={matchId,round,started:new Map()};morphStates.set(root,state);
 }
 const cards=hand.querySelectorAll('.crystalline-illustrated[data-crystal-rank]');
 const allowed=motion&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 if(cards.length&&allowed)prewarmAtlases();
 const counts=new Map();
 for(const card of cards){
  const rank=Number(card.dataset.crystalRank),index=(counts.get(rank)||0)+1;
  counts.set(rank,index);const key=rank+':'+index,atlas=crystallineGrowthAtlas(rank);
  if(!atlas)continue;
  const now=globalThis.performance?.now?.()??Date.now();
  if(!state.started.has(key))state.started.set(key,allowed?now:null);
  const start=state.started.get(key),face=card.querySelector('.crystal-face');
  if(!face)continue;
  if(!allowed||start===null){face.querySelector('.crystal-morph-layer')?.remove();continue}
  const elapsed=Math.max(0,now-start);
  if(elapsed>=MORPH_MS||!loadAtlas(atlas)||face.querySelector('.crystal-morph-layer'))continue;
  const layer=card.ownerDocument.createElement('span');layer.className='crystal-morph-layer';layer.setAttribute('aria-hidden','true');
  layer.style.setProperty('--crystal-morph-delay',-elapsed+'ms');
  layer.style.setProperty('background-image','url("'+atlas+'")');
  face.append(layer);
  globalThis.setTimeout(()=>layer.remove(),MORPH_MS-elapsed+30);
 }
}
