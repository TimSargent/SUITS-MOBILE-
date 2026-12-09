const val=r=>({103:3,106:6,108:8,14:11}[r]??(r>=212&&r<=216?r-200:Math.min(r,10)));
export function fieldEffects(s,i,k,resolved=false){
 const p=s.players[i],o=s.players[1-i],a=p.played||[],b=o.played||[],r=a[k],out=[];
 if(r===undefined)return out;
 const result=resolved?s.result:null,id=result?.abilities?.[i]??p.ability,target=result?.targets?.[i]??p.target,x=result?.infiltration??s.infiltrationSwap;
 if((id==='overclock'||id==='mutation')&&r===target)out.push(id==='overclock'?'+4':'+2');
 const cancelled=key=>p[key==='singularity'?'singularityCancelled':key==='queen'?'cancelledQueen':'cancelledDrone']||(result?.aftonEvents??s.aftonEvents)?.some(e=>e.type==='countermeasure'&&e.side===1-i&&e.effect===key);
 if(id==='apex')out.push('APEX');
 if(id==='full-offensive')out.push('OFFENSIVE');
 if(id==='singularity'&&!cancelled('singularity')&&k===a.findIndex(v=>val(v)===Math.max(...a.map(val))))out.push('2×');
 if(x&&(x.side===i?x.ownSlot===k:x.enemySlot===k))out.push('SWAP');
 if(id==='overgrowth'&&((k>0&&a[k-1]<r)||(k<a.length-1&&r<a[k+1])))out.push('GROW');
 if(id==='harmony'&&b.includes(r)&&new Set(a.filter(v=>b.includes(v))).size>=2)out.push('MATCH');
 const straight=result?.details?.[i]?.smallStraight??(s.cfg?.smallStraight===true&&!p.allInCards&&a.length===3&&[2,3,4].every(v=>a.includes(v))&& !['Alien Collective','Predator'].includes(p.faction));
 if(straight)out.push('RUN');
 const sig=result?.details?.[i]?.signature??(s.cfg?.signatureCombos===true&&a.length===3&&((p.faction==='Verd'&&[3,5,7].every((v,j)=>(p.signatureRanks??a)[j]===v))||(p.faction==='Boffin'&&[6,4,2].every((v,j)=>(p.signatureRanks??a)[j]===v))));
 if(sig)out.push(p.faction==='Verd'?'BLOOM':'PROTOCOL');
 if(p.allInCards?.length||result?.allIn?.active?.[i])out.push('ALL IN');
 if(p.faction==='Alien Collective'){
  const units=a.map((v,j)=>x&&x.side!==i&&x.enemySlot===j?x.rank:v);
  if(units[k]===103&&!cancelled('queen'))out.push('QUEEN');
  if(units[k]===106&&!cancelled('drone')&&units.filter(v=>v===106).length>=3)out.push('SWARM');
  if(units[k]===108&&units.filter(v=>v===108).length>=2&&p.alienTier!=='scout')out.push('HIVE');
 }
 return out;
}

// Publish strictly per-slot labels, never an unrevealed target, ability, or hand.
export function publicFieldEffects(s){
 const resolved=s.result?.round===s.round&&(s.phase==='shop'||s.phase==='end')&&!s.endReason;
 return s.players.map((p,i)=>p.played.map((_,k)=>fieldEffects(s,i,k,resolved)));
}
