import {displayFaction} from './faction-display-v1113.mjs';
export function installPlayerSnapshots({getApi,onError,doc=document}){
  const $=id=>doc.getElementById(id), list=$('player-snapshot-list'), status=$('player-snapshot-status');
  const refresh=$('player-snapshot-refresh'), previous=$('player-snapshot-prev'), next=$('player-snapshot-next');
  const summary=$('player-snapshot-summary');
  let offset=0,generation=0,busy=false;
  const node=(type,text)=>{const el=doc.createElement(type);el.textContent=text;return el;};
  const date=value=>value?new Date(value).toLocaleString():'Not recorded';
  const toggle=value=>value?'On':'Off';
  function reset(){
    generation++;busy=false;offset=0;
    list.replaceChildren();status.textContent='';summary.textContent='';
    next.disabled=previous.disabled=true;refresh.disabled=false;
  }
  function player(row){
    const card=doc.createElement('details');
    card.append(node('summary',row.name+' · '+row.solo+' solo · '+row.pvp+' PvP'));
    card.append(node('p','Solo: '+row.wins+' W / '+row.losses+' L / '+row.draws+' D · Most played: '+(displayFaction(row.favorite)||'Not recorded')));
    card.append(node('p','PvP wins: '+row.pvpWins+' · Career XP: '+(row.xp??'Not recorded')+' · Last match: '+date(row.lastMatch)));
    if(row.settings){
      const s=row.settings;
      card.append(node('p','Music '+toggle(s.music)+' · Sound FX '+toggle(s.sfx)+' · Debriefs '+(s.debrief==='auto'?'Automatic':'Manual')));
      card.append(node('p','Settings reported '+date(s.reportedAt)+' · v'+s.build));
    }else card.append(node('p','Settings not reported yet.'));
    return card;
  }
  async function load(at=offset){
    if(busy)return;
    const rev=generation;busy=true;refresh.disabled=next.disabled=previous.disabled=true;
    status.textContent='Loading player snapshots…';
    try{
      const data=await getApi().devRoom({action:'playerSnapshots',offset:at});
      if(rev!==generation)return;
      offset=at;
      list.replaceChildren(...data.players.map(player));
      summary.textContent='Music: '+data.musicOff+' off · '+data.musicOn+' on · '+Math.max(0,data.total-data.musicOff-data.musicOn)+' not reported';
      status.textContent=data.total?'Players '+(offset+1)+'–'+Math.min(data.total,offset+data.players.length)+' of '+data.total+' · Refreshed '+date(data.asOf):'No players have claimed a screen name.';
      next.disabled=offset+50>=data.total;previous.disabled=!offset;
    }catch(e){
      if(rev===generation&&!onError(e)){
        status.textContent='Could not load player snapshots. Try Refresh.';
        previous.disabled=!offset;
      }
    }finally{if(rev===generation){busy=false;refresh.disabled=false;}}
  }
  refresh.onclick=()=>void load(0);
  previous.onclick=()=>void load(Math.max(0,offset-50));
  next.onclick=()=>void load(offset+50);
  return {load,reset};
}
