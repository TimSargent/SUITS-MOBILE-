// Referral-only CP mechanic. Pure rules module; match engine integration pending.
// Human unique-rank decks only until duplicate-rank factions have card-instance IDs.
export const SHARE_THE_WEALTH=Object.freeze({id:'share-the-wealth',name:'Share the Wealth',cost:15,maxDraw:5,maxDiscard:5,usesPerMatch:1});
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export function beginShareTheWealth(actor,target,{entitled=false,round}={}){
 check(entitled===true,'Verified referral entitlement required');
 check(actor.id!==target.id&&!actor.eliminated&&!target.eliminated,'Invalid opponent');
 check(Number.isInteger(round)&&round>=1,'Invalid round');
 check(!actor.shareTheWealthUsed,'Share the Wealth already used this match');
 check(Number.isInteger(actor.cp)&&actor.cp>=SHARE_THE_WEALTH.cost,'Insufficient CP');
 check(!target.shareTheWealth&&!target.played?.length,'Must activate before deployment; cannot stack');
 const all=[...target.hand,...target.deck,...(target.discard??[]),...(target.spent??[]),...(target.removed??[])];
 check(all.every(r=>Number.isInteger(r)&&r>=2&&r<=14)&&new Set(all).size===all.length,'Human unique-rank cards required');
 const deck=[...target.deck],hand=[...target.hand],drawn=[];
 while(drawn.length<SHARE_THE_WEALTH.maxDraw&&deck.length){const rank=deck.pop();drawn.push(rank);hand.push(rank)}
 check(drawn.length>0,'No cards available to draw');
 return {actor:{...actor,cp:actor.cp-SHARE_THE_WEALTH.cost,shareTheWealthUsed:true},target:{...target,deck,hand,shareTheWealth:{round,drawn}}};
}
export function settleShareTheWealth(target,round){
 const effect=target.shareTheWealth;
 if(!effect||effect.round!==round)return {target,removed:[]};
 // Match the number actually drawn, capped at five and by remaining hand size.
 // Initial deterministic policy: remove unused forced draws first, then remaining original hand cards in hand order.
 // Never remove already-deployed cards or recycle permanently removed cards.
 const forced=new Set(effect.drawn),count=Math.min(SHARE_THE_WEALTH.maxDiscard,effect.drawn.length,target.hand.length);
 const removed=[...target.hand.filter(r=>forced.has(r)),...target.hand.filter(r=>!forced.has(r))].slice(0,count);
 const gone=new Set(removed);
 const next={...target,hand:target.hand.filter(r=>!gone.has(r)),removed:[...(target.removed??[]),...removed]};
 delete next.shareTheWealth;
 return {target:next,removed};
}
