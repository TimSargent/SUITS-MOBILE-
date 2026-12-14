// Server-side Tables primitives. Never send the raw target state to clients.
// score(player, target) must be the canonical rules adapter; cardsLeft counts hand + undealt deck after combat.
export const DENSE_FOG_DEFAULT=Object.freeze({numerator:2,denominator:3});
export function denseFogCap(round,startingHp,fog=DENSE_FOG_DEFAULT){
 if(!Number.isInteger(round)||round<1)throw Error('Invalid engagement number');
 if(!Number.isSafeInteger(startingHp)||startingHp<1||startingHp>100)throw Error('Invalid starting HP');
 if(!fog||!Number.isSafeInteger(fog.numerator)||!Number.isSafeInteger(fog.denominator)||fog.denominator<1||fog.numerator<0||fog.numerator>=fog.denominator||fog.denominator>1000)throw Error('Invalid Dense Fog setting');
 return round===1?Math.floor(startingHp*fog.numerator/fog.denominator):null;
}

export function resolveTableRound(players, score, required=()=>3, context){
 if(!context)throw Error('Server round context required');
 const {round,startingHp,fog=DENSE_FOG_DEFAULT,minimumRemaining,warp=false}=context;
 const cap=denseFogCap(round,startingHp,fog);
 if(!Array.isArray(players)||players.length<2||players.length>5)throw Error('2–5 seated players required');
 const active=players.filter(p=>!p.eliminated&&p.life>0);
 if(active.length<2)throw Error('Battle already ended');
 const ids=new Set(players.map(p=>p.id));if(ids.size!==players.length)throw Error('Duplicate seats');
 const alive=new Map(active.map(p=>[p.id,p]));
 const totals=new Map(),rawDamage=new Map(active.map(p=>[p.id,0]));
 for(const p of active){
  if(!alive.has(p.attackTarget)||p.attackTarget===p.id)throw Error('Invalid classified target');
  if(!Array.isArray(p.played)||p.played.length!==required(p))throw Error('Required deployment incomplete');
  if(!Number.isFinite(p.life)||!Number.isInteger(p.cardsLeft)||p.cardsLeft<0)throw Error('Invalid player state');
  const n=score(p,alive.get(p.attackTarget));if(!Number.isFinite(n)||n<0)throw Error('Invalid score');
  totals.set(p.id,n);
 }
 // Individual attack lines show raw margins; apply protection once to total incoming damage.
 const attacks=active.map(p=>{const dealt=Math.max(0,warp?totals.get(p.attackTarget)-totals.get(p.id):totals.get(p.id)-totals.get(p.attackTarget));rawDamage.set(p.attackTarget,rawDamage.get(p.attackTarget)+dealt);return {from:p.id,to:p.attackTarget,damage:dealt}});
 const damage=new Map(active.map(p=>[p.id,Math.max(0,(cap===null?rawDamage.get(p.id):Math.min(cap,rawDamage.get(p.id),Math.max(0,p.life-1)))-(p.shield||0))]));
 const fogAbsorbed=Object.fromEntries(active.map(p=>[p.id,cap===null?0:rawDamage.get(p.id)-Math.min(cap,rawDamage.get(p.id),Math.max(0,p.life-1))]));
 const next=players.map(p=>{if(!alive.has(p.id))return {...p};const life=Math.max(0,p.life-damage.get(p.id));const reason=life===0?'hp':p.cardsLeft<(minimumRemaining??required({...p,played:[]}))?'cards':null;return {...p,life,eliminated:!!reason,eliminationReason:reason}});
 const survivors=next.filter(p=>!p.eliminated&&p.life>0);
 const candidates=survivors.length===0?next.filter(p=>alive.has(p.id)&&p.life>0):survivors;
 const best=candidates.length?Math.max(...candidates.map(p=>p.life)):0;
 const leaders=candidates.filter(p=>p.life===best);
 const finished=survivors.length<=1;
 return {round,players:next,attacks,scores:Object.fromEntries(totals),rawDamage:Object.fromEntries(rawDamage),damage:Object.fromEntries(damage),fog:{active:cap!==null,cap,absorbed:fogAbsorbed},finished,winner:finished&&leaders.length===1?leaders[0].id:null,draw:finished&&leaders.length!==1};
}

export function lockTableTarget(state,actor,target){
 if(state.phase!=='targeting')throw Error('Targeting closed');
 if(!state.active.includes(actor)||!state.active.includes(target)||actor===target)throw Error('Invalid target');
 if(Object.hasOwn(state.targets,actor))throw Error('Target already locked');
 const targets={...state.targets,[actor]:target};
 return {...state,targets,phase:state.active.every(id=>Object.hasOwn(targets,id))?'combat':'targeting'};
}

export function tableTargetView(state,viewer){
 if(!state.active.includes(viewer))throw Error('Not an active seat');
 return {phase:state.phase,locked:state.active.filter(id=>Object.hasOwn(state.targets,id)),ownTarget:state.targets[viewer]??null,...(['reveal','finished'].includes(state.phase)?{targets:{...state.targets}}:{})};
}
