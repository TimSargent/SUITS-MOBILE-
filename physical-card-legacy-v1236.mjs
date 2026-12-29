// Match-local identity is never an account/serial claim. The server resolves
// (original seat, printed slot) against the frozen match-card snapshot.
import {physicalEnabled,physicalCoordinates,printed,upgraded,zombie} from './universal-abilities-v1155.mjs';
const base=(f,r)=>f==='Alien Collective'?({103:3,106:6,108:8}[r]??0):f==='Crystalline'?Math.floor((r-400)/10):r===14?11:Math.min(r,10);
const key=x=>x.seat+':'+x.position;
const seatNumber=(s,id)=>typeof id==='number'?id:s.players.findIndex(p=>p.id===id);
const identity=(s,owner,raw)=>physicalCoordinates(raw,owner,s.players[owner]?.faction);
function roundStore(s){
 const store=s.physicalRound;
 if(store?.round===s.round)return store;
 return s.physicalRound={round:s.round,entries:{},last:{}};
}
function entry(s,owner,raw){
 if(!physicalEnabled(s))return null;
 const id=identity(s,owner,raw);
 if(!id||s.players[id.seat]?.faction!==id.faction)return null;
 const store=roundStore(s);
 return store.entries[key(id)]??=( {...id,deployed:false,combatValue:0,roundFinisher:false,finalBlow:false,comboCompleted:false,comebackWin:false,abilities:[]} );
}
const addAbility=(e,a)=>{if(e&&a&&!e.abilities.includes(a))e.abilities.push(a)};
function flags(e,r){if(upgraded(r))addAbility(e,'illegal-upgrade');if(zombie(r))addAbility(e,'zombify')}
export function recordPhysicalDeployment(s,controller,raw,owner=controller){
 const i=seatNumber(s,controller),o=seatNumber(s,owner),e=entry(s,o,raw);
 if(!e)return;
 e.deployed=true;flags(e,raw);roundStore(s).last[i]=key(e);
}
export function recordPhysicalAbility(s,owner,raw,ability){
 const i=seatNumber(s,owner),e=entry(s,i,raw);addAbility(e,ability);return e;
}
const isWon=(r,i)=>r.warp?r.scores[i]<r.scores[1-i]:r.scores[i]>r.scores[1-i];
// Round records remain compact and separate from the capped diagnostic event
// trace. No hands, shuffled order, private selections or account IDs enter it.
export function finishPhysicalRound(s,r,ownerAt=(i)=>i){
 if(!physicalEnabled(s))return;
 const store=roundStore(s),table=Array.isArray(r.players),fields=table?s.players.map(p=>p.played):r.cards;
 const won=i=>table?r.attacks?.some(a=>a.from===s.players[i].id&&a.damage>0):isWon(r,i);
 const damage=i=>table?r.damage?.[s.players[i].id]:r.damage?.[i];
 const life=i=>table?r.players[i]?.life:r.life?.[i];
 for(let i=0;i<fields.length;i++){
  const cards=fields[i];
  for(let j=0;j<cards.length;j++){
   let raw=cards[j],owner=seatNumber(s,ownerAt(i,j));
   const artifact=s.verdArtifacts?.[raw];
   if(artifact&&!artifact.fusion){raw=artifact.rank;owner=artifact.owner;}
   const e=entry(s,owner,raw);if(!e)continue;
   e.deployed=true;flags(e,raw);e.combatValue=Math.max(e.combatValue,base(e.faction,printed(raw)));
   // Award a finisher only when the actual last deployment survives and still
   // belongs to its original controlling seat; no inferred swap/combo credit.
   if(j===cards.length-1&&store.last[i]===key(e)&&e.seat===i&&won(i)){
    e.roundFinisher=true;
    if(table){
     const lethal=r.attacks?.filter(a=>a.from===s.players[i].id&&a.damage>0&&r.players.find(p=>p.id===a.to)?.life===0&&(r.damage?.[a.to]??0)>0&&r.attacks.filter(b=>b.to===a.to&&b.damage>0).length===1);
     e.finalBlow=!!lethal?.length;
     e.comboCompleted=['full-offensive','afton-straight-4','afton-straight-5'].includes(r.players[i].ability);
    }else{
     e.finalBlow=life(1-i)===0&&life(i)>0&&damage(1-i)>0&&!r.allIn?.failed?.[1-i]&&!r.massExtinction;
     e.comboCompleted=!!(r.details?.[i]?.smallStraight>0||r.details?.[i]?.signature||(s.players[i].faction==='Afton Down'&&cards.length>=3&&r.details?.[i]?.faction>0));
    }
   }
   if(e.seat===i&&won(i)&&life(i)>0&&life(i)+(damage(i)??0)<=3)e.comebackWin=true;
  }
  if(!table){
   const a=r.abilities?.[i],t=r.targets?.[i];
   if(['mutation','overclock'].includes(a)&&t!=null&&cards.includes(t))recordPhysicalAbility(s,i,t,a);
  }
 }
 if(!table){
  for(const e of r.recon??[])recordPhysicalAbility(s,e.side,e.ownRank,'advanced');
  for(const e of r.verdDiscard??[]){if(e.ability==='symbiosis'){recordPhysicalAbility(s,e.side,e.rank,'symbiosis');recordPhysicalAbility(s,e.side,e.other,'symbiosis');}}
  for(const e of r.undyingRoots??[])recordPhysicalAbility(s,e.side,e.rank,'undying-roots');
  for(const e of r.symbiosisSacrifice??[])recordPhysicalAbility(s,e.side,e.rank,'symbiosis');
 }else{
  for(const e of r.abilityEvents??[]){
   if(e.kind==='fusion'){recordPhysicalAbility(s,e.actor,e.rank,'symbiosis');recordPhysicalAbility(s,e.actor,e.other,'symbiosis');}
   if(e.kind==='synaptic-network')recordPhysicalAbility(s,e.actor,e.rank,'synaptic-network');
  }
 }
 r.physicalLegacy=Object.values(store.entries).map(e=>({...e,abilities:[...e.abilities].sort()}));
}
// Tag only the card that actually moved; an untagged human rank represents the
// matching unique slot of its original seat until it is transferred.
export function physicalCardFromSnapshot(cards,raw,ownSeat){
 const id=physicalCoordinates(raw);
 if(!id||id.seat!==ownSeat)return null;
 return (cards??[]).find(c=>c.faction===id.faction&&c.card_position===id.position)||null;
}
