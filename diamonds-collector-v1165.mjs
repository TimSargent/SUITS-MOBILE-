import {humanCard as baseHumanCard} from './battle-ui-v1029.mjs';

export const DIAMOND_RANKS=Object.freeze([14,2,3,4,5,6,7,8,9,10,11,12,13]);
const pad=(n,width)=>String(n).padStart(width,'0');
const validSerial=n=>Number.isInteger(n)&&n>=1&&n<=99999;
const rankLabel=r=>({14:'A',11:'J',12:'Q',13:'K'}[r]||String(r));

export function diamondIdentity(rank,deck){
 if(!DIAMOND_RANKS.includes(rank)||deck?.faction!=='Diamonds'||deck.edition!==1||
    deck.card_count!==13||!validSerial(deck.serial))return null;
 const edition=pad(deck.edition,2),serial=pad(deck.serial,5),position=pad(rank===14?1:rank,2);
 return Object.freeze({edition,serial,position,cardId:'DIA-'+edition+'-'+serial+'-'+position});
}

export function humanCard(rank,faction,action='',extra='',deck=null){
 const base=baseHumanCard(rank,faction,action,extra);
 if(faction!=='Diamonds'||!DIAMOND_RANKS.includes(rank))return base;
 const id=diamondIdentity(rank,deck);
 let markup=base.replace('class="card ','class="card collector-diamond ');
 if(id)markup=markup.replace(' aria-label=', ' data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" aria-label=')
  .replace('aria-label="'+rankLabel(rank)+' Diamonds"','aria-label="'+rankLabel(rank)+' Diamonds, collector '+id.cardId+'"');
 const serial=id?'<span class="collector-serial"><b>'+id.edition+'</b><span> / </span>Nº '+id.serial+'</span>':'';
 return markup.replace('</button>','<span class="collector-face" aria-hidden="true"><img src="./assets/diamonds-collector-v1165/'+rank+'.webp" alt="" draggable="false">'+serial+'</span></button>');
}

// Only attach the authenticated user's serial to cards that belong to their deck.
export function fieldCardOwner(s,side,slot){
 const x=s?.infiltrationSwap;
 return x&&(x.side===side&&x.ownSlot===slot||x.side!==side&&x.enemySlot===slot)?1-side:side;
}

// Entitlements are fetched from RLS-protected server rows, never from local storage.
export function createDiamondCollection(api){
 let deck=null,owner=null,generation=0,state='idle';
 return {
  get deck(){return deck},get state(){return state},
  forOwner(uid){return uid&&uid===owner?deck:null},
  reset(){generation++;deck=null;owner=null;state='idle'},
  async load(expectedOwner=null){
   const token=++generation;deck=null;owner=null;state='loading';
   try{
    const data=await api.collectibleDecks();
    if(token!==generation)return null;
    if(!data?.uid||expectedOwner&&data.uid!==expectedOwner){state='empty';return null}
    owner=data.uid;
    const candidate=Array.isArray(data.decks)?data.decks.find(d=>d.owner_user_id===owner&&diamondIdentity(14,d)):null;
    deck=candidate?Object.freeze({...candidate}):null;
    state=deck?'ready':'empty';
    return deck;
   }catch(e){if(token===generation){deck=null;owner=null;state='error'}return null}
  }
 };
}
