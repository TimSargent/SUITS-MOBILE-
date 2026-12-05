export const ALL_IN={minRound:3,maxBase:10,score:15};
const legalRank=r=>Number.isInteger(r)&&r>=2&&r<=14;
const base=r=>r===14?11:Math.min(r,10);

export function canCompleteAllIn(deployed,hand){
 const need=3-deployed.length;
 if(need<0||deployed.some(r=>!legalRank(r)))return false;
 const lowest=hand.filter(legalRank).map(base).sort((a,b)=>a-b).slice(0,need);
 return lowest.length===need&&deployed.reduce((n,r)=>n+base(r),0)+lowest.reduce((a,b)=>a+b,0)<=ALL_IN.maxBase;
}

export function canActivateAllIn(s,i){
 const p=s?.players?.[i];
 return !!(p&&s.cfg.allIn===true&&s.phase==='play'&&s.turn===i&&s.round>=ALL_IN.minRound&&
  p.faction==='Verd'&&!p.played.length&&!p.allInCards&&
  p.ability!=='full-offensive'&&!p.infiltrationReady&&canCompleteAllIn([],p.hand));
}

export function activateAllIn(s,i){
 if(!canActivateAllIn(s,i))return false;
 s.players[i].allInCards=[];
 return true;
}

export function canPlayAllInCard(p,r){
 if(!p.allInCards)return true;
 const i=p.hand.indexOf(r);
 return i>=0&&canCompleteAllIn([...p.allInCards,r],p.hand.filter((_,j)=>i!==j));
}

export function allInPoints(p){
 return p.allInCards?.length===3&&canCompleteAllIn(p.allInCards,[])?ALL_IN.score:0;
}

// Use actual HP after ordinary combat and shields, before either side’s forfeit.
export function settleAllIn(players){
 const active=players.map(p=>!!p.allInCards);
 if(!active.some(Boolean))return null;
 const failed=players.map((_,i)=>active[i]&&players[1-i].life>0);
 const forfeitHp=players.map((p,i)=>failed[i]?p.life:0);
 players.forEach((p,i)=>{if(failed[i])p.life=0});
 return {active,failed,forfeitHp};
}
