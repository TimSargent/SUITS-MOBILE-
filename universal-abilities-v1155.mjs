// Universal playtest. Tagged cards retain their printed rank and a unique match-local identity.
export const UNIVERSAL=Object.freeze([
 {id:'zombify',name:'Zombify',cost:1,desc:'Recover a discarded card at −2 attack. Exile it after deployment.'},
 {id:'illegal-upgrade',name:'Illegal Upgrade',cost:2,desc:'Choose two discarded cards. Each gains +2 attack for this match.'},
 {id:'boomerang',name:'Boomerang',cost:3,desc:'Return an enemy deployment to hand. It cannot deploy again this engagement; the enemy may replace it.'},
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
export function mapPrinted(r,fn){if(!tagged(r))return fn(r);const old=data(r),rank=fn(old.rank);return -(BASE+old.serial*STRIDE+rank*32+old.origin*4+old.flags)}
export const upgraded=r=>tagged(r)&&!!(data(r).flags&1);
export const zombie=r=>tagged(r)&&!!(data(r).flags&2);
export const modifier=r=>2*Number(upgraded(r))-2*Number(zombie(r));
export const originFaction=(r,f)=>tagged(r)?factions[data(r).origin]||f:f;
export const modifiedValue=(r,base)=>Math.max(0,base(printed(r))+modifier(r));
export function tag(s,r,f,flag=0){
 const rank=printed(r);if(!Number.isInteger(rank)||rank<2||rank>=1000)throw Error('Unsupported card for universal ability');
 const old=tagged(r)?data(r):null,serial=old?.serial??(s.universalSerial=(s.universalSerial??0)+1);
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
  const r=tag(s,pile[i],p.faction,id==='zombify'?2:1);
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
