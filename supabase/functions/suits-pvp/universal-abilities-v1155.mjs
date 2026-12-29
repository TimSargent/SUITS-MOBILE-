// Universal playtest. Tagged cards retain their printed rank and a unique match-local identity.
export const UNIVERSAL=Object.freeze([
 {id:'zombify',name:'Zombify',cost:1,desc:'Recover a discarded card at −2 attack. Exile it after deployment.'},
 {id:'illegal-upgrade',name:'Illegal Upgrade',cost:2,desc:'Choose two discarded cards. Each gains +2 attack for this match.'},
 {id:'boomerang',name:'Boomerang',cost:6,desc:'Return an enemy deployment to hand. It cannot deploy again this engagement; the enemy may replace it.'},
 {id:'warp-world',name:'Warp World',cost:6,desc:'Lowest total score wins this engagement. Announced before combat.'},
 {id:'shield-breaker',name:'Shield Breaker',cost:6,desc:'Halve the target’s highest deployed attack value (round down), then exile it.'},
 {id:'annex',name:'Annex',cost:7,desc:'Exchange ownership of one deployed card from each side for this match. Entry effects retrigger.'}
].map(a=>Object.freeze({...a,universal:true})));
export const isUniversal=id=>UNIVERSAL.some(a=>a.id===id);
const BASE=1000000,STRIDE=32000;
const factions=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline','Mimics','Vanguard'];
export const tagged=r=>Number.isSafeInteger(r)&&r<=-BASE;
const data=r=>{const n=-r-BASE,rest=n%STRIDE;return {serial:Math.floor(n/STRIDE),rank:Math.floor(rest/32),origin:Math.floor(rest%32/4),flags:rest%4}};
export const printed=r=>tagged(r)?data(r).rank:r;
// Physical tokens reserve a disjoint serial range. Repeated combat ranks are
// distinct without changing printed rank, value, growth or universal modifiers.
// Rank-unique human cards keep their established numeric representation until
// moved or modified; their initial owner + printed rank is their physical key.
const PHYSICAL_FIRST=1000,PHYSICAL_WIDTH=16;
export const PHYSICAL_FACTIONS=Object.freeze(factions.slice(0,6));
export const physicalEnabled=s=>s?.physicalIdentity===1||s?.cfg?.physicalIdentity===1;
export function physicalPosition(f,rank){
 if(f==='Alien Collective')return rank===103?13:null;
 if(f==='Crystalline'){const base=rank-(rank-400)%10;return base===500?12:base===520?13:null;}
 return PHYSICAL_FACTIONS.slice(0,4).includes(f)&&rank>=2&&rank<=14?(rank===14?1:rank):null;
}
function physicalRankMatches(f,pos,rank){
 if(f==='Alien Collective')return rank===(pos<=7?106:pos<=12?108:103);
 if(f==='Crystalline'){const base=pos<=6?470:pos<=11?480:pos===12?500:520;return rank>=base&&rank<=base+3;}
 return physicalPosition(f,rank)===pos;
}
export function physicalToken(f,seat,pos,rank,flags=0){
 if(!PHYSICAL_FACTIONS.includes(f)||!Number.isInteger(seat)||seat<0||seat>4||!Number.isInteger(pos)||pos<1||pos>13||!physicalRankMatches(f,pos,rank))throw Error('Invalid physical card');
 return -(BASE+(PHYSICAL_FIRST+seat*PHYSICAL_WIDTH+pos)*STRIDE+rank*32+factions.indexOf(f)*4+flags);
}
export function physicalCoordinates(r,seat,f){
 if(tagged(r)){
  const d=data(r),n=d.serial-PHYSICAL_FIRST,owner=Math.floor(n/PHYSICAL_WIDTH),position=n%PHYSICAL_WIDTH,origin=factions[d.origin];
  return owner>=0&&owner<=4&&position>=1&&position<=13&&physicalRankMatches(origin,position,d.rank)?{seat:owner,position,faction:origin,rank:d.rank}:null;
 }
 // Only human ranks are unambiguous without a token. Never infer alien copies.
 if(!PHYSICAL_FACTIONS.slice(0,4).includes(f))return null;
 const position=physicalPosition(f,r);
 return position&&Number.isInteger(seat)&&seat>=0&&seat<=4?{seat,position,faction:f,rank:r}:null;
}
export function physicalDeck(f,ranks,seat,enabled){
 if(!enabled||!['Alien Collective','Crystalline'].includes(f))return ranks;
 return ranks.map((rank,i)=>physicalToken(f,seat,i+1,rank));
}
export const effectTagged=(r,seat=null)=>tagged(r)&&(!physicalCoordinates(r)||modifier(r)!==0||(seat!==null&&physicalCoordinates(r).seat!==seat));
// Identity-only duplicates should not change tactical probability or tie-breaking.
export function distinctCombatChoices(cards,seat){const seen=new Set();return cards.filter(r=>{const k=effectTagged(r,seat)?r:printed(r);if(seen.has(k))return false;seen.add(k);return true;});}

export function mapPrinted(r,fn){if(!tagged(r))return fn(r);const old=data(r),rank=fn(old.rank);return -(BASE+old.serial*STRIDE+rank*32+old.origin*4+old.flags)}
export const upgraded=r=>tagged(r)&&!!(data(r).flags&1);
export const zombie=r=>tagged(r)&&!!(data(r).flags&2);
export const modifier=r=>2*Number(upgraded(r))-2*Number(zombie(r));
export const originFaction=(r,f)=>tagged(r)?factions[data(r).origin]||f:f;
export const modifiedValue=(r,base)=>Math.max(0,base(printed(r))+modifier(r));
export function tag(s,r,f,flag=0,seat=null){
 const rank=printed(r);if(!Number.isInteger(rank)||rank<2||rank>=1000)throw Error('Unsupported card for universal ability');
 const old=tagged(r)?data(r):null;
 if(!old&&physicalEnabled(s)){const id=physicalCoordinates(r,seat,f);if(id)return physicalToken(f,seat,id.position,rank,flag);}
 const serial=old?.serial??(s.universalSerial=(s.universalSerial??0)+1);
 const origin=old?.origin??Math.max(0,factions.indexOf(f));
 return -(BASE+serial*STRIDE+rank*32+origin*4+((old?.flags??0)|flag));
}
export const supported=r=>Number.isInteger(printed(r))&&printed(r)>=2&&printed(r)<1000;
export const discardChoices=(p,id,pile)=>pile.map((r,slot)=>({rank:r,slot})).filter(x=>supported(x.rank)&&!zombie(x.rank)&&(id!=='illegal-upgrade'||!upgraded(x.rank)));
export function chooseDiscard(s,p,pile,id,slots){
 const n=id==='zombify'?1:id==='illegal-upgrade'?2:0;
 const legal=discardChoices(p,id,pile).map(x=>x.slot);
 if(!n||!Array.isArray(slots)||slots.length!==n||new Set(slots).size!==n||slots.some(i=>!legal.includes(i)))return false;
 for(const i of [...slots].sort((a,b)=>b-a)){
  const r=tag(s,pile[i],p.faction,id==='zombify'?2:1,s.players?.indexOf(p));
  if(id==='zombify'){pile.splice(i,1);p.hand.push(r)}else pile[i]=r;
 }
 return true;
}
export function highestSlot(cards,value){let best=-1;for(let i=0;i<cards.length;i++)if(supported(cards[i])&&(best<0||value(cards[i],i)>value(cards[best],best)))best=i;return best}
export function scoreMargin(own,enemy,warp=false){return warp?enemy-own:own-enemy}
export const warpActive=players=>players.some(p=>!p.eliminated&&p.ability==='warp-world');
export const canUseUniversal=p=>['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'].includes(p.faction);
export const universalCatalog=(p,pile)=>canUseUniversal(p)?UNIVERSAL.map(a=>({...a,available:p.cp>=a.cost&&(!['zombify','illegal-upgrade'].includes(a.id)||discardChoices(p,a.id,pile).length>=(a.id==='zombify'?1:2))})): [];
export function cardNote(r){return [upgraded(r)?'+2 UPGRADE':'',zombie(r)?'−2 ZOMBIE · EXILE':''].filter(Boolean).join(' · ')}
