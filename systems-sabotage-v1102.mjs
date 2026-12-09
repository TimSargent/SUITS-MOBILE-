export const SYSTEMS_SABOTAGE={id:'systems-sabotage',name:'Systems Sabotage',cost:3,goal:3};
export function sabotageProgress(profile){
 const history=(profile?.history||[]).filter(m=>m?.mode==='career'&&m.faction==='Boffin'&&m.endReason!=='inactivity'&&['win','loss','draw'].includes(m.outcome)&&m.roundLog?.length>0).length;
 return Math.min(SYSTEMS_SABOTAGE.goal,Math.max(0,Number.isSafeInteger(profile?.systemsSabotageProgress)?profile.systemsSabotageProgress:0,history));
}
export const sabotageUnlocked=profile=>profile?.founderCpPlaytest===true||sabotageProgress(profile)>=SYSTEMS_SABOTAGE.goal;
