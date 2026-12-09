// Consecutive printed human ranks, any deployment order, Ace high.
export function isAftonStraight(cards){if(!Array.isArray(cards)||cards.length!==3||cards.some(r=>!Number.isInteger(r)||r<2||r>14))return false;const a=[...cards].sort((x,y)=>x-y);return a[1]===a[0]+1&&a[2]===a[1]+1;}
export const aftonStraightPoints=cards=>isAftonStraight(cards)?7:0;
export const aftonHarmonyPoints=cards=>isAftonStraight(cards)?3:0;
export function possibleStraights(played,hand){if(played.length>3||new Set(played).size!==played.length)return [];const out=[];for(let n=2;n<=12;n++){const a=[n,n+1,n+2];if(played.every(r=>a.includes(r))&&a.every(r=>played.includes(r)||hand.includes(r)))out.push(a);}return out;}
export function straightBotRank(p,value){const opts=possibleStraights(p.played,p.hand);if(!opts.length)return null;const best=opts.sort((a,b)=>b.reduce((n,r)=>n+value(r),0)-a.reduce((n,r)=>n+value(r),0))[0];return best.filter(r=>p.hand.includes(r)).sort((a,b)=>value(b)-value(a)||b-a)[0]??null;}
