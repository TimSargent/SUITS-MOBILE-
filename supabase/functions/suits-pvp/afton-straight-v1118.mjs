// Consecutive printed human ranks, any deployment order, Ace high.
export function isAftonStraight(cards){if(!Array.isArray(cards)||cards.length!==3||cards.some(r=>!Number.isInteger(r)||r<2||r>14))return false;const a=[...cards].sort((x,y)=>x-y);return a[1]===a[0]+1&&a[2]===a[1]+1;}
// Expanded playtest: longest distinct consecutive printed-rank run, Ace high.
export const aftonPrintedValue=r=>r===14?11:Math.min(r,10);
export function straightRuns(played,hand,length){
 if(![3,4,5].includes(length)||played.length>length||new Set(played).size!==played.length)return [];
 const pool=new Set([...played,...hand]);const out=[];
 for(let n=2;n<=15-length;n++){const run=Array.from({length},(_,i)=>n+i);if(played.every(r=>run.includes(r))&&run.every(r=>pool.has(r)))out.push(run)}
 return out;
}
export function expandedStraightLength(cards){
 for(const length of [5,4,3])if(straightRuns([],cards,length).length)return length;
 return 0;
}
export const aftonStraightPoints=(cards,expanded=false)=>{
 if(!expanded)return isAftonStraight(cards)?7:0;
 const n=expandedStraightLength(cards);
 if(n===5)return Math.max(11,45-cards.reduce((sum,r)=>sum+aftonPrintedValue(r),0));
 return n===4?9:n===3?7:0;
};
export function expandedStraightLegal(p,r){
 if(![4,5].includes(p.offensiveLength))return true;
 const runs=straightRuns(p.played,p.hand,p.offensiveLength);
 // Opponent disruption can break the sequence; allow normal deployment rather than stall.
 return !runs.length||runs.some(run=>run.includes(r));
}
export const aftonHarmonyPoints=cards=>isAftonStraight(cards)?3:0;
export function possibleStraights(played,hand){if(played.length>3||new Set(played).size!==played.length)return [];const out=[];for(let n=2;n<=12;n++){const a=[n,n+1,n+2];if(played.every(r=>a.includes(r))&&a.every(r=>played.includes(r)||hand.includes(r)))out.push(a);}return out;}
export function straightBotRank(p,value){const opts=[4,5].includes(p.offensiveLength)?straightRuns(p.played,p.hand,p.offensiveLength):possibleStraights(p.played,p.hand);if(!opts.length)return null;const best=opts.sort((a,b)=>b.reduce((n,r)=>n+value(r),0)-a.reduce((n,r)=>n+value(r),0))[0];return best.filter(r=>p.hand.includes(r)).sort((a,b)=>value(b)-value(a)||b-a)[0]??null;}
