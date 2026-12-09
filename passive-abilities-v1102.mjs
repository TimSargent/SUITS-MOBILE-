import {SYSTEMS_SABOTAGE,sabotageProgress,sabotageUnlocked} from './systems-sabotage-v1102.mjs';
import {secondChanceProgress,SECOND_CHANCE_MATCHES} from './hand-disruption-v1040.mjs';

const catalog=[{
  id:'second-chance', name:'Second Chance', goal:SECOND_CHANCE_MATCHES,
  progress:secondChanceProgress,
  description:'Trade a 2 from your hand to recover a card your opponent just made you discard.',
  unlockText:'Finish three standard Career matches. Wins, losses, and draws count.',
  scope:'Solo · No CP'
},{id:SYSTEMS_SABOTAGE.id,name:SYSTEMS_SABOTAGE.name,goal:SYSTEMS_SABOTAGE.goal,progress:sabotageProgress,isUnlocked:sabotageUnlocked,description:'Boffin: discard a 2 through Advanced Recon and optionally pay 3 CP. After deployment, the opponent must choose one deployed card to discard. Gladiators are protected.',unlockText:'Finish three standard Career matches as Boffin. Wins, losses and draws count.',scope:'Solo · Boffin · Optional 3 CP',progressLabel:'Boffin Career matches',unlockedLabel:'Unlocked · Optional'}];

export function passiveAbilities(profile) {
  return catalog.map(({progress,isUnlocked,...ability})=>{
    const completed=progress(profile);
    return {...ability,completed,unlocked:isUnlocked?isUnlocked(profile):completed>=ability.goal};
  });
}

export function renderPassives(profile) {
  const list=passiveAbilities(profile);
  const earned=list.filter(a=>a.unlocked);
  return {
    profile:(earned.length?earned.map(a=>a.name).join(', ')+' unlocked.':'No passive abilities unlocked yet.')+
      (list.length>earned.length?' '+list.filter(a=>!a.unlocked).map(a=>a.name+': '+a.completed+' / '+a.goal+' '+(a.progressLabel||'Career matches')+'.').join(' '):''),
    arsenal:list.map(a=>'<article class="passive-card"><div class="row"><b>'+a.name+'</b><span class="passive-status" data-unlocked="'+a.unlocked+'">'+(a.unlocked?(a.unlockedLabel||'Unlocked · Always on'):'Locked')+'</span></div><p>'+a.description+'</p>'+
      (!a.unlocked?'<label class="passive-progress">'+a.completed+' / '+a.goal+' '+(a.progressLabel||'Career matches')+'<progress max="'+a.goal+'" value="'+a.completed+'"></progress></label><small>'+a.unlockText+'</small>':'<small>'+a.scope+'</small>')+'</article>').join('')
  };
}
