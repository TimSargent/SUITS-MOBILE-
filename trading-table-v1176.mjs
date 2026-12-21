// Trading Table beta shares immutable identifiers with the collection renderer.
import {collectibleIdentity,collectibleFinish,rankForCard,isAlienCollectible} from './diamonds-collector-v1165.mjs?v=1199';
export const OFFER_TYPES=Object.freeze(['trade','gift']);
export const TRADE_TABS=Object.freeze([
 ['trade','Direct Trades'],['gift','Gifting'],['offers','My Offers'],['history','Trade History'],['market','Marketplace']
]);
export const printedRank=rankForCard;
export const rankLabel=r=>({14:'Ace',11:'Jack',12:'Queen',13:'King'}[r]||String(r));
export function canonicalCard(c){
 const rank=printedRank(c),id=collectibleIdentity(rank,c);
 if(!id||c.card_id!==id.cardId)return null;
 return {...c,owner_user_id:c.owner_user_id||'trade-preview'};
}
import {cardName} from './collection-base-decks-v1188.mjs?v=1199';
export function cardLabel(c){
 const v=canonicalCard(c);if(!v)return 'Card unavailable';
 return cardName(v.faction,printedRank(v))+' · '+v.faction+' · Nº '+String(v.serial).padStart(5,'0')+(isAlienCollectible(v.faction)?' · '+String(v.card_position).padStart(2,'0')+'/13':'')+(collectibleFinish(printedRank(v),v)==='foil'?' · Foil':'');
}
export function ownedOptions(cards,offers=[]){
 const reserved=new Set(offers.filter(o=>o.direction==='outgoing'&&o.status==='pending').map(o=>o.offered?.card_id));
 return cards.map(c=>canonicalCard(c)).filter(Boolean).map(c=>({...c,reserved:reserved.has(c.card_id)})).sort((a,b)=>a.faction.localeCompare(b.faction)||a.card_position-b.card_position||a.edition-b.edition||a.serial-b.serial);
}
export function prepareOffer({id,kind,recipient,offered,requested},own,other,players){
 if(!OFFER_TYPES.includes(kind)||!/^[-a-f0-9]{36}$/i.test(id)||!players.includes(recipient))throw Error('Choose a commander.');
 if(!own.some(c=>c.card_id===offered&&!c.reserved&&canonicalCard(c)))throw Error('Choose a card you currently own without an open offer.');
 if(kind==='trade'&&!other.some(c=>c.card_id===requested&&canonicalCard(c)))throw Error('Choose the card you want to receive.');
 if(kind==='gift'&&requested)throw Error('A gift cannot request a card.');
 if(kind==='trade'&&requested===offered)throw Error('Select two different cards.');
 return {id,kind,recipient,offered,requested:kind==='trade'?requested:null};
}
export function availableActions(offer){
 if(offer.status!=='pending')return [];
 return offer.direction==='incoming'?['accept','decline']:offer.direction==='outgoing'?['cancel']:[];
}
export const statusLabel=s=>({pending:'Pending',completed:'Completed',declined:'Declined',cancelled:'Cancelled',expired:'Expired',unavailable:'Unavailable'}[s]||'Unavailable');
export const actionLabel=a=>({accept:'Accept',decline:'Decline',cancel:'Cancel offer'}[a]||a);
export function countIncoming(offers){return offers.filter(o=>o.status==='pending'&&o.direction==='incoming').length}
