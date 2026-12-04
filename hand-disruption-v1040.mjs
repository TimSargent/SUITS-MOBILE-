/**
 * A paid preparation effect that consumes a card from each hand.
 * Validation is atomic: never reveal or discard anything through a failed commit.
 * The caller owns payment, eligibility and visibility for the active ability.
 */
export function discardPair(actor, opponent, ownRank, opposingRank, minimum=[3,3]) {
  if (!actor||!opponent||actor===opponent) return false;
  const own=actor.hand.indexOf(ownRank),enemy=opponent.hand.indexOf(opposingRank);
  if (own<0||enemy<0||actor.hand.length<=minimum[0]||opponent.hand.length<=minimum[1]) return false;
  actor.hand.splice(own,1);
  opponent.hand.splice(enemy,1);
  actor.discard.push(ownRank);
  opponent.discard.push(opposingRank);
  removeOne(actor.revealed,opposingRank);
  removeOne(opponent.revealed,ownRank);
  return true;
}
function removeOne(visible,rank) {
  const i=visible?.indexOf(rank)??-1;
  if(i>=0)visible.splice(i,1);
}

// Prepare a single reaction tied to an actual enemy-caused discard.
// Keep this server-side in online play, and don't advertise the hidden 2.
export function discardWithRecovery(state,side,ownRank,opposingRank,minimum=[3,3]) {
  if(state.phase!=='prepare'||![0,1].includes(side)||state.discardReaction) return false;
  const actor=state.players[side],opponent=state.players[1-side];
  if(!discardPair(actor,opponent,ownRank,opposingRank,minimum))return false;
  state.discardReaction={side:1-side,rank:opposingRank,index:opponent.discard.length-1};
  return true;
}
export function canRecoverDiscard(state,side) {
  const offer=state?.discardReaction,p=state?.players?.[side];
  return state?.phase==='prepare'&&offer?.side===side&&p?.discard[offer.index]===offer.rank&&p.hand.includes(2);
}
export function respondToDiscard(state,side,recover) {
  const offer=state?.discardReaction;
  if(state?.phase!=='prepare'||!offer||offer.side!==side||typeof recover!=='boolean')return false;
  if(recover){
    if(!canRecoverDiscard(state,side))return false;
    const p=state.players[side],foe=state.players[1-side];
    p.discard.splice(offer.index,1);
    p.hand.splice(p.hand.indexOf(2),1,offer.rank);
    p.discard.push(2);
    removeOne(foe.revealed,2);
  }
  delete state.discardReaction;
  return true;
}


export const SECOND_CHANCE_MATCHES=3;
export function secondChanceProgress(profile) {
  const saved=Number.isInteger(profile?.secondChanceProgress)?profile.secondChanceProgress:0;
  const played=(profile?.history||[]).filter(m=>m?.mode==='career'&&['win','loss','draw'].includes(m.outcome)).length;
  return Math.min(SECOND_CHANCE_MATCHES,Math.max(0,saved,played));
}
