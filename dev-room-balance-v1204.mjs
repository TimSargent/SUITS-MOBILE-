import {displayFaction} from './faction-display-v1113.mjs';
export function installBalanceSeason({getApi,onError}){
 const $=id=>document.getElementById(id);let generation=0;
 const status=$('balance-status'),matchups=$('balance-matchups'),abilities=$('balance-abilities');
 const row=values=>{const tr=document.createElement('tr');for(const value of values){const td=document.createElement('td');td.textContent=value;tr.append(td)}return tr};
 const pairing=x=>displayFaction(x.faction)+' vs '+displayFaction(x.opponent);
 const pct=x=>x==null?'—':x+'%';
 const reset=()=>{generation++;matchups.replaceChildren();abilities.replaceChildren();status.textContent='Waiting for current-season matches.'};
 async function load(){
  const now=++generation;matchups.replaceChildren();abilities.replaceChildren();status.textContent='Loading current-season results…';
  try{
   const data=await getApi().devRoom({action:'balanceSeason',mode:$('balance-mode').value,difficulty:$('balance-difficulty').value});
   if(now!==generation)return;
   status.textContent=(data.truncated?'Partial dataset (5,000 records maximum). ':'')+(data.total.matches?data.total.matches+' completed matches · '+pct(data.total.knockoutRate)+' knockouts · '+data.total.averageRounds+' average rounds. ':'No eligible matches in this cohort yet. ')+(data.excluded?data.excluded+' incomplete or nonstandard records excluded. ':'')+'Matchups with fewer than 20 games are marked early data.';
   matchups.replaceChildren(...data.matchups.map(x=>row([pairing(x),[x.mode,x.difficulty,x.customDeck?'custom':'starter',x.playerAlienTier,x.alienTier].filter(Boolean).join(' / '),x.matches+(x.smallSample?' · early data':''),[x.wins,x.losses,x.draws].join('/'),pct(x.winRate),x.averageRounds,pct(x.knockoutRate)])));
   abilities.replaceChildren(...data.abilities.map(x=>row([pairing(x),x.mode+' / '+x.difficulty,x.side===0?'Player':'STRATOS',x.ability,x.roundUses,x.actorRoundWins,x.activations+' / '+x.misses,x.hpDamage+' / '+x.pointReduction])));
  }catch(e){if(now!==generation||onError(e))return;status.textContent='Current-season results unavailable. Historical results are still available below.'}
 }
 $('balance-mode').onchange=load;$('balance-difficulty').onchange=load;
 return {load,reset};
}
