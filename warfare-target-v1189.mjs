// Target selection is based exclusively on the server's currently legal visible slots.
export function targetStage(state){return ['universal','sabotage'].includes(state?.clock?.stage)}
export function battlefieldTarget(state,me,side,slot){
 if(!targetStage(state))return null;
 const rank=state.players?.[side]?.played?.[slot];
 if(rank==null)return null;
 if(state.clock.stage==='sabotage')return side===me&&state.sacrifice?.slots?.includes(slot)?{action:'sabotage-discard:'+slot,selectedSide:null}:null;
 const q=state.universalReaction;
 const own=side===me,choices=own?q?.slots:q?.enemySlots;
 return choices?.some(x=>x.slot===slot&&x.rank===rank)?{action:(own?'universal-own:':'universal-enemy:')+slot,selectedSide:own?'own':'enemy'}:null;
}
export function legalTargetSelection(state,me,own,enemy){
 const q=state?.universalReaction;
 const a=Number.isInteger(own)&&battlefieldTarget(state,me,me,own)?.selectedSide==='own'?own:null;
 const b=Number.isInteger(enemy)&&battlefieldTarget(state,me,1-me,enemy)?.selectedSide==='enemy'?enemy:null;
 return {own:a,enemy:b,ready:!!q&&b!==null&&(!q.slots||a!==null)};
}
