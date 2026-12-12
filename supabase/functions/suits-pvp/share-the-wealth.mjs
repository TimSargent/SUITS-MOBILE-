// Experimental referral-only CP mechanic; not wired into live matches.
// Human decks only until card-instance identities exist for duplicate-rank factions.
export const SHARE_THE_WEALTH=Object.freeze({id:'share-the-wealth',name:'Share the Wealth',cost:15,maxDraw:15});
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export function beginShareTheWealth(actor,target,{entitled=false,round,maxDraw=SHARE_THE_WEALTH.maxDraw}={}){
 check(entitled===true,'Verified referral entitlement required');
 check(actor.id!==target.id&&!actor.eliminated&&!target.eliminated,'Invalid opponent');
 check(Number.isInteger(round)&&round>=1,'Invalid round');
 check(Number.isInteger(actor.cp)&&actor.cp>=SHARE_THE_WEALTH.cost,'Insufficient CP');
 check(Number.isInteger(maxDraw)&&maxDraw>=1&&maxDraw<=15,'Invalid forced draw count');
 check(!target.shareTheWealth&&!target.played?.length,'Must activate before deployment; cannot stack');
 const all=[...target.hand,...target.deck,...(target.discard??[]),...(target.spent??[]),...(target.removed??[])];
 check(all.every(r=>Number.isInteger(r)&&r>=2&&r<=14)&&new Set(all).size===all.length,'Human unique-rank cards required');
 // No duplicate creation or automatic recycle. Only the available draw pile is used.
 const deck=[...target.deck],hand=[...target.hand],drawn=[];
 while(drawn.length<maxDraw&&deck.length){const rank=deck.pop();drawn.push(rank);hand.push(rank)}
 check(drawn.length>0,'No cards available to draw');
 return {actor:{...actor,cp:actor.cp-SHARE_THE_WEALTH.cost},target:{...target,deck,hand,shareTheWealth:{round,drawn}}};
}
export function settleShareTheWealth(target,round){
 const effect=target.shareTheWealth;
 if(!effect||effect.round!==round)return {target,removed:[]};
 // All unplayed forced draws disappear permanently; original hand and deployed cards follow normal rules.
 const forced=new Set(effect.drawn),removed=target.hand.filter(r=>forced.has(r));
 const next={...target,hand:target.hand.filter(r=>!forced.has(r)),removed:[...(target.removed??[]),...removed]};
 delete next.shareTheWealth;
 return {target:next,removed};
}
