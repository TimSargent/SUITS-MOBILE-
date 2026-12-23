import {scoreMargin} from './universal-abilities-v1155.mjs';
// Daily mission schedule; shared UTC dates, stable across devices. 78 compatible combinations.
export const factions=["Diamonds","Verd","Afton Down","Boffin","Alien Collective","Crystalline"];
export const objectives=[["engage3","Win 3 engagements",3,250],["play2","Complete 2 matches",2,150],["wins2","Win 2 matches",2,300],["damage25","Deal 25 total damage",25,250],["margin10","Win an engagement by 10 points",1,300],["cp3","Activate 3 CP abilities",3,200],["engage5","Win 5 engagements",5,350],["different","Defeat a different faction",1,250],["noCP","Win without using CP abilities",1,400],["health","Win with at least 75% HP remaining",1,400],["sweep","Win without losing an engagement",1,500],["streak","Win 2 consecutive matches",2,450],["variety","Win using 2 different factions",2,350],["pvp","Win a PvP or Tables match",1,400],["play3","Complete 3 matches",3,200],["custom","Win using a custom deck",1,300],["damage50","Deal 50 total damage",50,400],["veteran","Win a Veteran AI match",1,350],["op","Defeat STRATOS on OP",1,750],["wins3","Win 3 matches",3,500]];
const weekFaction=[0,1,2,3,4,5,6,7],weekUniversal=[12,13,14,15,16],hardFaction=[8,9,10,11],hardUniversal=[17,18,19],anchor=Date.UTC(2026,11,14);
export function dailyChallenge(now=new Date()){
 const day=now.toISOString().slice(0,10),offset=Math.floor((Date.parse(day+'T00:00:00Z')-anchor)/86400000);
 const n=((offset%5040)+5040)%5040,week=Math.floor(n/7),weekday=n%7;
 let group,slot,restricted=false;
 if(weekday===5){group=hardFaction;slot=week;restricted=true}
 else if(weekday===6){group=hardUniversal;slot=week}
 else if([0,2,3].includes(weekday)){group=weekFaction;slot=week*3+[0,2,3].indexOf(weekday);restricted=true}
 else{group=weekUniversal;slot=week*2+[1,4].indexOf(weekday)}
 const oi=group[slot%group.length],o=objectives[oi],cycle=Math.floor(slot/group.length);
 const eligible=['cp3','noCP'].includes(o[0])?factions.filter(f=>f!=='Crystalline'):factions;
 const faction=restricted?eligible[(oi+cycle)%eligible.length]:null;
 return {day,id:'daily-'+day,key:o[0],title:o[1],faction,goal:o[2],reward:o[3],mode:o[0]==='pvp'?'online':['veteran','op'].includes(o[0])?'solo':'any'};
}
function matchRows(profile,task){
 return [...new Map([...(profile?.history??[]),...(profile?.dailyHistory??[]),...(profile?.onlineHistory??[])].filter(m=>m?.id&&m.date?.slice(0,10)===task.day&&['career','competitive','warfare','tables'].includes(m.mode)&&!['inactivity','forfeit','abandoned','timeout'].includes(m.endReason)&&m.xp>0).map(m=>[m.id,m])).values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function cpCount(m){
 if(Number.isInteger(m.cpUses))return m.cpUses;
 const b=m.behavior;if(b&&Number.isFinite(b.cpDecisions)&&Number.isFinite(b.cpSaved))return Math.max(0,b.cpDecisions-b.cpSaved);
 if(Array.isArray(m.roundLog)&&m.roundLog.every(r=>Array.isArray(r.abilities)))return m.roundLog.filter(r=>r.abilities[0]).length;
 return null;
}
function countProgress(task,rows){
 const matches=rows.filter(m=>!task.faction||m.faction===task.faction),wins=matches.filter(m=>m.outcome==='win'),rounds=matches.flatMap(m=>m.roundLog??[]),winRound=r=>Number.isFinite(r.scores?.[0])&&Number.isFinite(r.scores?.[1])&&scoreMargin(r.scores[0],r.scores[1],r.warp)>0;
 switch(task.key){
 case 'engage3':case 'engage5':return rounds.filter(winRound).length;
 case 'play2':case 'play3':return matches.length;
 case 'wins2':case 'wins3':return wins.length;
 case 'damage25':case 'damage50':return rounds.reduce((n,r)=>n+Math.max(0,Number(r.damage?.[1])||0),0);
 case 'margin10':return rounds.some(r=>winRound(r)&&scoreMargin(r.scores[0],r.scores[1],r.warp)>=10)?1:0;
 case 'cp3':return matches.reduce((n,m)=>n+(cpCount(m)??0),0);
 case 'different':return wins.some(m=>m.opponent&&m.opponent!==m.faction)?1:0;
 case 'noCP':return wins.some(m=>cpCount(m)===0)?1:0;
 case 'health':return wins.some(m=>Number.isFinite(m.hp?.[0])&&m.hp[0]>=(m.startingHp??15)*.75)?1:0;
 case 'sweep':return wins.some(m=>m.roundLog?.length&&m.roundLog.every(winRound))?1:0;
 case 'streak':{let run=0,best=0;for(const m of rows){run=m.outcome==='win'&&m.faction===task.faction?run+1:0;best=Math.max(best,run)}return best}
 case 'variety':return new Set(wins.map(m=>m.faction)).size;
 case 'pvp':return wins.some(m=>['warfare','tables'].includes(m.mode))?1:0;
 case 'custom':return wins.some(m=>m.customDeck===true)?1:0;
 case 'veteran':case 'op':return wins.some(m=>['career','competitive'].includes(m.mode)&&(m.aiDifficulty??m.difficulty)===(task.key==='op'?'overpowered':'veteran'))?1:0;
 default:return 0;
 }
}
export function dailyProgress(profile,now=new Date()){
 const task=dailyChallenge(now),rows=matchRows(profile,task);
 return {...task,progress:Math.min(task.goal,countProgress(task,rows)),earned:profile?.dailyRewardDay===task.day||rows.some(m=>m.dailyChallenge===task.id)};
}
export function awardDaily(profile,reward,record,now=new Date()){
 if(!reward?.eligible||!record||record!==profile.history.at(-1)||!['career','competitive'].includes(record.mode)||record.endReason==='inactivity')return false;
 const d=dailyProgress(profile,now);if(record.date?.slice(0,10)!==d.day||d.earned||d.progress<d.goal)return false;
 record.dailyChallenge=d.id;profile.dailyRewardDay=d.day;profile.xp+=d.reward;profile.spendable+=d.reward;
 if(profile.factions[record.faction])profile.factions[record.faction].xp+=d.reward;
 record.xp+=d.reward;reward.total+=d.reward;reward.after=profile.xp;reward.rows.push({name:'Daily Challenge · '+d.title,xp:d.reward});return true;
}
export function awardOnlineDaily(profile,now=new Date()){
 const d=dailyProgress(profile,now);if(d.earned||d.progress<d.goal)return false;
 profile.dailyRewardDay=d.day;profile.xp+=d.reward;profile.spendable+=d.reward;return true;
}
