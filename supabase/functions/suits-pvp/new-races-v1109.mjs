export const MIMICS='Mimics',CRYSTALLINE='Crystalline',NEW_RACES=[MIMICS,CRYSTALLINE];
export const M4=304,M8=308,M10=310,M12=312;
export const MIMIC_DECK=Object.freeze([...Array(6).fill(M4),...Array(3).fill(M8),...Array(3).fill(M10),M12]);
// 400 + printed rank * 10 + growth stage. Stages 0–3 distinguish same-base cards at different growth.
export const crystal=(base,stage=0)=>400+base*10+stage;
export const CRYSTAL_DECK=Object.freeze([...Array(6).fill(crystal(7)),...Array(5).fill(crystal(8)),crystal(10),crystal(12)]);
export const isMimicCard=r=>MIMIC_DECK.includes(r);
export const isCrystalCard=r=>Number.isInteger(r)&&[4,6,7,8,10,12].includes(Math.floor((r-400)/10))&&(r-400)%10>=0&&(r-400)%10<=3;
export const isNewRace=p=>NEW_RACES.includes(p?.faction);
export const specialValue=r=>isMimicCard(r)?(r===M12?11:r-300):isCrystalCard(r)?Math.floor((r-400)/10)+2*((r-400)%10):undefined;
export const resetGrowth=r=>isCrystalCard(r)?r-(r-400)%10:r;
export const grow=r=>isCrystalCard(r)?Math.min(resetGrowth(r)+3,r+1):r;
export const growth=r=>isCrystalCard(r)?2*((r-400)%10):0;
export const openingLegal=(p,r)=>p.faction!==MIMICS||(p.played.length===0?(p.hand.includes(M12)?r===M12:true):r!==M12);
export function fieldValue(p,slot,value){return p.fieldValues?.[slot]??(value(p.played[slot])+(p.ability==='swarm-ascendancy'&&p.played[slot]===106?1:0))}
export function applyMimic(s,i,r,value,counter){
 const p=s.players[i],o=s.players[1-i],slot=p.played.length-1;
 const set=(side,k,v)=>{(s.players[side].fieldValues??=[])[k]=v};
 const copy=(side,k,v)=>{const q=s.players[side];if(counter(side,'mimic-copy',M4))return;set(side,k,v);(s.mimicEvents??=[]).push({type:'copy',side,slot:k,value:v})};
 if(p.faction===MIMICS&&r===M4){
  if(o.secondDeploymentValue!=null)copy(i,slot,o.secondDeploymentValue);
  else (p.pendingCopies??=[]).push(slot);
 }
 if(p.faction===MIMICS&&r===M8&&!p.mimicExchangeUsed&&o.played.length&&!counter(i,'mimic-exchange',M8)){
  const k=o.played.length-1,v=fieldValue(o,k,value);set(i,slot,v);set(1-i,k,8);p.mimicExchangeUsed=true;(s.mimicEvents??=[]).push({type:'exchange',side:i,slot,enemySlot:k,value:v});
 }
 // Freeze the second deployment value after that card's immediate effect; resolve waiting copies once.
 if(p.played.length===2&&p.secondDeploymentValue==null){
  p.secondDeploymentValue=fieldValue(p,slot,value);
  for(const k of o.pendingCopies||[])copy(1-i,k,p.secondDeploymentValue);
  o.pendingCopies=[];
 }
}
export function raceCard(r,action='',extra=''){
 const v=specialValue(r),m=isMimicCard(r),g=growth(r),symbol=m?'◈':'◇',caption=m?({304:'COPY',308:'EXCHANGE',310:'MIMIC',312:'OPEN FIRST'}[r]):g===6?'MAX GROWTH':g?'GROWTH +'+g:'CRYSTALLINE';
 return '<button class="card race-card '+(m?'mimic-card':'crystal-card')+' '+extra+'" '+(action?'data-action="'+action+'"':'disabled')+' aria-label="'+(m?MIMICS:CRYSTALLINE)+', '+v+' points, '+caption+'"><span class="corner">'+v+'</span><span class="pip"><strong>'+v+'</strong><i>'+symbol+'</i></span><small class="race-caption">'+caption+'</small></button>';
}
