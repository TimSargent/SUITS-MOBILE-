import {CRYSTAL_DECK,resetGrowth} from './new-races-v1109.mjs';
import {printOverlay} from './card-print-v1201.mjs';
import {humanCard as baseHumanCard} from './battle-ui-v1029.mjs';

export const DIAMOND_RANKS=Object.freeze([14,2,3,4,5,6,7,8,9,10,11,12,13]);
const pad=(n,width)=>String(n).padStart(width,'0');
const validSerial=n=>Number.isInteger(n)&&n>=1&&n<=99999;
const rankLabel=r=>({14:'A',11:'J',12:'Q',13:'K'}[r]||String(r));
// Older print-ready faces contain conventional corner glyphs baked into the art.
// Cover only those glyphs with the official font; preserve artwork, pips and IDs.
const brandCorners=(rank,kind)=>rank===14?'':'<span class="collector-print-rank collector-print-rank-top '+kind+'">'+rankLabel(rank)+'</span><span class="collector-print-rank collector-print-rank-bottom '+kind+'">'+rankLabel(rank)+'</span>';


export const ALIEN_COLLECTIBLE_RANKS=Object.freeze({
 'Alien Collective':Object.freeze([...Array(7).fill(106),...Array(5).fill(108),103]),
 Crystalline:CRYSTAL_DECK,
});
const prefixes=Object.freeze({'Diamonds':'DIA','Verd':'VERD','Afton Down':'AFTON','Boffin':'BOFFIN','Alien Collective':'ALIENCOLLECTIVE',Crystalline:'CRYSTALLINE'});
export const isAlienCollectible=f=>Object.hasOwn(ALIEN_COLLECTIBLE_RANKS,f);
export function rankForCard(c){
 if(isAlienCollectible(c?.faction))return ALIEN_COLLECTIBLE_RANKS[c.faction][c.card_position-1];
 return c?.card_position===1||c?.card_position==null?14:c.card_position;
}
export function collectibleIdentity(rank,deck){
 if(!deck||!Object.hasOwn(prefixes,deck.faction)||deck.edition!==1||deck.card_count!==13||!validSerial(deck.serial))return null;
 const alien=isAlienCollectible(deck.faction);
 // Repeated alien ranks never resolve from a deck serial alone.
 const slot=alien?deck.card_position:rank===14?1:rank;
 if(alien?(!Number.isInteger(slot)||slot<1||slot>13||rankForCard(deck)!==(deck.faction==='Crystalline'?resetGrowth(rank):rank)):(!DIAMOND_RANKS.includes(rank)||deck.card_position!=null&&deck.card_position!==slot))return null;
 const edition=pad(deck.edition,2),serial=pad(deck.serial,5),position=pad(slot,2);
 const cardId=prefixes[deck.faction]+'-'+edition+'-'+serial+'-'+position;
 if(deck.card_id!=null&&deck.card_id!==cardId)return null;
 return Object.freeze({edition,serial,position,cardId});
}

export function diamondIdentity(rank,deck){return deck?.faction==='Diamonds'?collectibleIdentity(rank,deck):null}
export function deckForFaction(decks,faction,rank=null,cardId=null){
 const list=Array.isArray(decks)?decks:decks?[decks]:[];
 if(isAlienCollectible(faction)&&rank!=null&&!cardId)return null;
 return list.find(d=>d.faction===faction&&(rank==null||collectibleIdentity(rank,d))&&(!cardId||collectibleIdentity(rank,d)?.cardId===cardId))||null;
}
export function uniqueAlienMatchCard(rank,faction,cards){
 const ranks=ALIEN_COLLECTIBLE_RANKS[faction];
 if(!ranks||!Array.isArray(cards))return null;
 const base=faction==='Crystalline'?resetGrowth(rank):rank;
 if(ranks.filter(r=>r===base).length!==1)return null;
 const matching=cards.filter(c=>c?.faction===faction&&c.owner_user_id&&c.card_id&&collectibleIdentity(rank,c));
 return matching.length===1?matching[0]:null;
}
export function resolveCardSelection(cards,faction,rank,loadout,explicitPosition=null){
 if(isAlienCollectible(faction))return Number.isInteger(explicitPosition)?(cards||[]).find(c=>c.faction===faction&&c.card_position===explicitPosition&&collectibleIdentity(rank,c))||null:null;
 const position=rank===14?1:rank,selected=loadout?.cardSelections?.[position];
 if(selected===null)return null;
 return deckForFaction(cards,faction,rank,selected);
}
export function equipmentForLoadout(cards,loadout){
 return DIAMOND_RANKS.map(rank=>resolveCardSelection(cards,loadout?.faction,rank,loadout)).filter(Boolean);
}

// Cosmetic finishes come only from the authenticated server entitlement, not profile preferences.
export function collectibleFinish(rank,deck){
 const id=collectibleIdentity(rank,deck);
 if(deck?.faction==='Alien Collective')return id&&deck.owner_user_id&&deck.card_id===id.cardId&&Array.isArray(deck.foil_positions)&&deck.foil_positions.includes(Number(id.position))?'foil':'standard';
 return id&&!isAlienCollectible(deck.faction)&&deck.faction!=='Afton Down'&&deck.owner_user_id&&[11,12,13,14].includes(rank)&&Array.isArray(deck.foil_positions)&&deck.foil_positions.includes(Number(id.position))?'foil':'standard';
}
export function diamondFinish(rank,deck){return deck?.faction==='Diamonds'?collectibleFinish(rank,deck):'standard'}
function illustratedHumanCard(rank,faction,action='',extra='',deck=null){
 const base=baseHumanCard(rank,faction,action,extra);
 if(faction==='Boffin'&&DIAMOND_RANKS.includes(rank)){
  const id=deck?.faction===faction&&deck.owner_user_id?collectibleIdentity(rank,deck):null;
  const foil=!!id&&collectibleFinish(rank,deck)==='foil';
  let markup=base.replace('class="card ','class="card collector-boffin '+(foil?'collector-foil collector-boffin-foil-'+rank+' ':''));
  if(id)markup=markup.replace(' aria-label=', ' data-collector-faction="Boffin" data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" aria-label=')
   .replace('aria-label="'+rankLabel(rank)+' Boffin"','aria-label="'+rankLabel(rank)+' Boffin, collector '+id.cardId+(foil?', holographic foil':'')+'"');
  const serial=id?'<span class="collector-serial"><b>'+id.edition+'</b> / Nº '+id.serial+'</span>':'';
  return markup.replace('</button>','<span class="collector-face" aria-hidden="true"><img src="./assets/boffin-collector-v1190/'+rank+(foil?'-foil':'')+'.webp" alt="" draggable="false">'+serial+'</span></button>');
 }
 if(faction==='Afton Down'&&DIAMOND_RANKS.includes(rank)){
  const id=deck?.faction===faction&&deck.owner_user_id?collectibleIdentity(rank,deck):null;
  let markup=base.replace('class="card ','class="card collector-afton ');
  if(id)markup=markup.replace(' aria-label=', ' data-collector-faction="Afton Down" data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" aria-label=')
   .replace('aria-label="'+rankLabel(rank)+' Afton Down"','aria-label="'+rankLabel(rank)+' Afton Down, collector '+id.cardId+'"');
  const serial=id?'<span class="collector-serial"><b>'+id.edition+'</b> / Nº '+id.serial+'</span>':'';
  return markup.replace('</button>','<span class="collector-face" aria-hidden="true"><img src="./assets/afton-collector-v1173/'+rank+'.webp" alt="" draggable="false">'+serial+'</span></button>');
 }
 if(faction==='Verd'&&DIAMOND_RANKS.includes(rank)){
  const id=deck?.faction==='Verd'&&deck.owner_user_id?collectibleIdentity(rank,deck):null;
  const foil=!!id&&collectibleFinish(rank,deck)==='foil';
  // The original Joshua artwork belongs only to the server-assigned relic cards.
  // It follows the verified card through a trade, not the viewer or signup number alone.
  const customDeck=!!id&&deck.art_variant==='joshua-relic'&&deck.serial===1;
  const custom=customDeck&&[11,12,13,14].includes(rank);
  let markup=base;
  if(id)markup=markup.replace(' aria-label=', ' data-collector-faction="Verd" data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" aria-label=')
   .replace('aria-label="'+rankLabel(rank)+' Verd"','aria-label="'+rankLabel(rank)+' Verd, collector '+id.cardId+(foil?', holographic foil':'')+'"');
  if(custom){
   const art=rank===13?'13-relic':String(rank);
   markup=markup.replace('class="card ','class="card collector-verd '+(foil?'collector-foil collector-verd-foil-'+art+' ':''));
   return markup.replace('</button>','<span class="collector-face" aria-hidden="true"><img src="./assets/verd-collector-v1170/'+art+'.webp" alt="" draggable="false">'+brandCorners(rank,rank===13?'verd-relic-print':'verd-court-print')+'</span></button>');
  }
  if(customDeck){
   markup=markup.replace('class="card ','class="card collector-verd-numbered ');
   return markup.replace('</button>','<span class="verd-numbered-serial"><b>'+id.edition+'</b> / Nº '+id.serial+'</span><span class="verd-shofar" aria-hidden="true"></span><span class="verd-numbered-footer" aria-hidden="true"><b>SUITS</b> · VERD · '+id.position+'/13</span></button>');
  }
  // Standard Verd faces, including unowned/guest previews, contain no baked serial.
  markup=markup.replace('class="card ','class="card collector-verd collector-verd-genesis '+(foil?'collector-foil collector-verd-genesis-foil-'+rank+' ':''));
  const serial=id?'<span class="collector-serial"><b>'+id.edition+'</b> / Nº '+id.serial+'</span>':'';
  return markup.replace('</button>','<span class="collector-face" aria-hidden="true"><img src="./assets/verd-collector-v1191/'+rank+(foil?'-foil':'')+'.webp" alt="" draggable="false">'+serial+'</span></button>');
 }
 if(faction!=='Diamonds'||!DIAMOND_RANKS.includes(rank))return base;
 const id=deck?.owner_user_id?diamondIdentity(rank,deck):null;
 const foil=diamondFinish(rank,deck)==='foil';
 let markup=base.replace('class="card ','class="card collector-diamond '+(foil?'collector-foil collector-foil-'+rank+' ':''));
 if(id)markup=markup.replace(' aria-label=', ' data-collector-faction="Diamonds" data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" aria-label=')
  .replace('aria-label="'+rankLabel(rank)+' Diamonds"','aria-label="'+rankLabel(rank)+' Diamonds, collector '+id.cardId+(foil?', holographic foil':'')+'"');
 const serial=id?'<span class="collector-serial"><b>'+id.edition+'</b> / Nº '+id.serial+'</span>':'';
 return markup.replace('</button>','<span class="collector-face" aria-hidden="true"><img src="./assets/diamonds-collector-v1165/'+rank+'.webp" alt="" draggable="false">'+serial+brandCorners(rank,rank===10?'diamond-number-print diamond-ten-print':rank<10?'diamond-number-print':'diamond-court-print')+'</span></button>');
}

// The legacy face artwork is retained as the artwork layer. Its baked index and
// footer are masked by the shared vector/text print layer, not regenerated.
export function humanCard(rank,faction,action='',extra='',deck=null){
 const markup=illustratedHumanCard(rank,faction,action,extra,deck);
 if(!DIAMOND_RANKS.includes(rank)||!['Diamonds','Verd','Afton Down','Boffin'].includes(faction))return markup;
 const id=deck?.owner_user_id&&deck.faction===faction?collectibleIdentity(rank,deck):null;
 const relic=!!id&&faction==='Verd'&&deck.art_variant==='joshua-relic'&&deck.serial===1;
 const cleaned=markup.replace(/<span class="(?:collector-serial|verd-numbered-serial|verd-numbered-footer)">.*?<\/span>/g,'')
  .replace(/<span class="collector-print-rank [^"]+">[^<]*<\/span>/g,'')
  .replace(/<span class="verd-shofar" aria-hidden="true"><\/span>/g,'');
 return cleaned.replace('</button>',printOverlay(rank,faction,id,{position:rank===14?1:rank,relic,stone:relic&&rank===13,baked:!relic||[11,12,13,14].includes(rank)})+'</button>');
}

// Only attach the authenticated user's serial to cards that belong to their deck.
export function fieldCardOwner(s,side,slot){
 const x=s?.infiltrationSwap;
 return x&&(x.side===side&&x.ownSlot===slot||x.side!==side&&x.enemySlot===slot)?1-side:side;
}

// Entitlements are fetched from RLS-protected server rows, never from local storage.
export function createDiamondCollection(api){
 let decks=Object.freeze([]),owner=null,generation=0,state='idle';
 return {
  get deck(){return deckForFaction(decks,'Diamonds')},get decks(){return decks},get state(){return state},
  forFaction(faction,rank=null,cardId=null){return deckForFaction(decks,faction,rank,cardId)},
  forOwner(uid,faction='Diamonds',rank=null,cardId=null){return uid&&uid===owner?deckForFaction(decks,faction,rank,cardId):null},
  allForOwner(uid){return uid&&uid===owner?decks:[]},
  reset(){generation++;decks=Object.freeze([]);owner=null;state='idle'},
  async load(expectedOwner=null){
   const token=++generation;decks=Object.freeze([]);owner=null;state='loading';
   try{
    const individual=typeof api.collectibleCards==='function';const data=await (individual?api.collectibleCards():api.collectibleDecks());
    if(token!==generation)return null;
    if(!data?.uid||expectedOwner&&data.uid!==expectedOwner){state='empty';return null}
    owner=data.uid;
    const source=individual?data.cards:data.decks;
    const candidates=Array.isArray(source)?source.filter(d=>d.owner_user_id===owner&&collectibleIdentity(rankForCard(d),d)):[];
    if(individual){
     decks=Object.freeze(candidates.map(d=>Object.freeze({...d,foil_positions:Object.freeze([...(d.foil_positions||[])])})));
     state=decks.length?'ready':'empty';return decks[0]||null;
    }
    decks=Object.freeze(['Diamonds','Verd','Afton Down','Boffin'].flatMap(faction=>{
     const d=candidates.find(x=>x.faction===faction);
     return d?[Object.freeze({...d,foil_positions:Object.freeze(Array.isArray(d.foil_positions)?[...d.foil_positions]:[])})]:[];
    }));
    state=decks.length?'ready':'empty';
    return decks[0]||null;
   }catch(e){if(token===generation){decks=Object.freeze([]);owner=null;state='error'}return null}
  }
 };
}
