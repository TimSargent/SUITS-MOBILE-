import {secondChanceProgress,SECOND_CHANCE_MATCHES} from './hand-disruption-v1040.mjs';

const catalog=[{
  id:'second-chance', name:'Second Chance', goal:SECOND_CHANCE_MATCHES,
  progress:secondChanceProgress,
  description:'Trade a 2 from your hand to recover a card your opponent just made you discard.',
  unlockText:'Finish three standard Career matches. Wins, losses, and draws count.',
  scope:'Solo · No CP'
}];

export function passiveAbilities(profile) {
  return catalog.map(({progress,...ability})=>{
    const completed=progress(profile);
    return {...ability,completed,unlocked:completed>=ability.goal};
  });
}

export function renderPassives(profile) {
  const list=passiveAbilities(profile);
  const earned=list.filter(a=>a.unlocked);
  return {
    profile:(earned.length?earned.map(a=>a.name).join(', ')+' unlocked.':'No passive abilities unlocked yet.')+
      (list.length>earned.length?' '+list.filter(a=>!a.unlocked).map(a=>a.name+': '+a.completed+' / '+a.goal+' Career matches.').join(' '):''),
    arsenal:list.map(a=>'<article class="passive-card"><div class="row"><b>'+a.name+'</b><span class="passive-status" data-unlocked="'+a.unlocked+'">'+(a.unlocked?'Unlocked · Always on':'Locked')+'</span></div><p>'+a.description+'</p>'+
      (!a.unlocked?'<label class="passive-progress">'+a.completed+' / '+a.goal+' Career matches<progress max="'+a.goal+'" value="'+a.completed+'"></progress></label><small>'+a.unlockText+'</small>':'<small>'+a.scope+'</small>')+'</article>').join('')
  };
}
