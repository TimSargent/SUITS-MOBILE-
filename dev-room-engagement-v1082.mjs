const labels={career:'Career',competitive:'Solo Competitive',practice:'Solo Practice',social:'Social PvP',ranked:'Ranked PvP'};
const time=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
export function installEngagement({getApi,onError,doc=document}){
 const $=id=>doc.getElementById(id), body=$('engagement-time-rows'),status=$('engagement-status'),refresh=$('engagement-refresh');
 let generation=0,busy=false;
 function reset(){
  generation++;busy=false;refresh.disabled=false;body.replaceChildren();status.textContent='';
  $('engagement-cohort').textContent='';$('engagement-funnel').textContent='';$('engagement-exits').textContent='';
 }
 async function load(){
  if(busy)return;
  const rev=generation;busy=true;refresh.disabled=true;status.textContent='Loading playtest engagement…';
  try{
   const d=await getApi().devRoom({action:'engagement'});
   if(rev!==generation)return;
   const f=d.firstSolo;
   status.textContent='Refreshed '+new Date(d.asOf).toLocaleString();
   $('engagement-cohort').textContent='Past '+d.cohortDays+' days: '+d.newFinished+' of '+d.newPlayers+' new players have a recorded finish. '+(d.newPlayers-d.newFinished)+' have no recorded finish.';
   $('engagement-funnel').textContent='First tracked solo attempt: '+f.starts+' started → '+f.firstCard+' played a card → '+f.firstRound+' completed a round → '+f.finished+' finished the match.';
   $('engagement-exits').textContent='Of those first attempts, '+f.left+' explicitly left, '+f.inactive+' have been inactive for 30+ minutes, and '+f.recent+' are recent or unresolved. '+d.repeatSolo+' players have finished at least two solo matches overall.';
   body.replaceChildren(...d.timed.map(t=>{
    const row=doc.createElement('tr');
    for(const val of [labels[t.mode]||t.mode,t.samples,time(t.mean),time(t.median)]){const td=doc.createElement('td');td.textContent=val;row.append(td);}
    return row;
   }));
  }catch(e){if(rev===generation&&!onError(e))status.textContent='Could not load engagement metrics. Try Refresh.'}
  finally{if(rev===generation){busy=false;refresh.disabled=false;}}
 }
 refresh.onclick=()=>void load();
 return {load,reset};
}
