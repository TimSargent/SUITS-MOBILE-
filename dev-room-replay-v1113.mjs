import {displayFaction} from './faction-display-v1113.mjs';
const el=(id)=>document.getElementById(id);
const tag=(type,text,klass)=>{const n=document.createElement(type);if(text!==undefined)n.textContent=text;if(klass)n.className=klass;return n;};
const names={'match-start':'Match started','engagement-start':'Engagement started','draw':'Hands refilled','purchase':'CP ability bought','save-cp':'Saved CP','prepare':'Prepared ability','ready':'Ready','deploy':'Card played','infiltration':'Infiltration attempted','extra-play':'Extra play earned','tactic':'Tactical ability','resolve':'Round resolved','cancel-ability':'Card ability blocked','remove-card':'Card removed','round-income':'Round CP awarded','match-end':'Match completed','debrief-open':'Debrief opened','debrief-continue':'Debrief dismissed','background':'Game backgrounded','foreground':'Game resumed'};
import {specialValue} from './new-races-v1109.mjs';
const label=(r)=>specialValue(r)??({11:'J',12:'Q',13:'K',14:'A',103:'Queen',106:'Drone',108:'Demon'}[r]??(r>=212&&r<=216?r-200:r));
const ability=x=>x?.replaceAll('-',' ');
const list=(a)=>a?.filter(x=>x!=null).join(' / ')||'—';
const time=(ms)=>ms==null?'—':Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+Math.floor(ms%1000/100);
function row(title,value){return tag('li',title+': '+value);}
function table(title,entries){
 const box=tag('details'),list=tag('ul');box.append(tag('summary',title),list);
 for(const [heading,value] of entries)list.append(row(heading,value));
 return box;
}
function scoreLine(x){
 if(!x)return '—';
 const base='Cards '+(x.base??0)+' + faction '+(x.faction??0)+' + CP '+(x.upgrade??0);
 return base+(x.smallStraight?' + straight '+x.smallStraight:'')+(x.allIn?' + All In '+x.allIn:'')+' = '+(x.total??'—');
}
function roundBreakdown(r){
 const entries=[
  ['Final score',list(r.scores)],['HP after round',list(r.life)],['Damage taken',list(r.damage)],['Damage blocked',list(r.blocked)],
  ['Side 1 deployed',r.cards?.[0]?.map((v,i)=>label(v)+(r.details?.[0]?.cardValues?.[i]!=null?' ('+r.details[0].cardValues[i]+')':'')).join(' → ')||'—'],['Side 2 deployed',r.cards?.[1]?.map((v,i)=>label(v)+(r.details?.[1]?.cardValues?.[i]!=null?' ('+r.details[1].cardValues[i]+')':'')).join(' → ')||'—'],
  ['Side 1 score',scoreLine(r.details?.[0])],['Side 2 score',scoreLine(r.details?.[1])],['Abilities',list(r.abilities?.map(ability))]];
 if(r.infiltration)entries.push(['Infiltration','Side '+(r.infiltration.side+1)+' swapped a 2 for '+label(r.infiltration.rank)]);
 if(r.hiveInterference)entries.push(['Hive Interference',r.hiveInterference.awarded+' CP awarded instead of '+r.hiveInterference.normal]);
 if(r.extraPlayTriggers?.some(x=>x?.length))entries.push(['Extra plays',list(r.extraPlayTriggers.map(x=>x.join(', ')||'none'))]);
 for(const x of r.aftonEvents||[])entries.push([x.type, 'Side '+(x.side+1)+' · '+(x.effect?ability(x.effect):'removed '+label(x.rank))]);
 for(const x of r.mimicEvents||[])entries.push(['Mimic '+x.type,'Side '+(x.side+1)+' · '+x.value+' points']);
 for(const x of r.recon||[])entries.push(['Advanced Recon','Side '+(x.side+1)+' · '+label(x.ownRank)+' and '+label(x.opposingRank)+(x.recovered?' · recovered':'')]);
 if(r.allIn?.failed?.includes(true))entries.push(['All In','Failed by side '+(r.allIn.failed.indexOf(true)+1)]);
 for(const [i,x] of (r.details||[]).entries()){
  if(x?.signature)entries.push(['Side '+(i+1)+' signature',ability(x.signature)]);
  if(x?.alien)entries.push(['Side '+(i+1)+' Hive bonuses','Synergy '+x.alien.synergy+' / Evolution '+x.alien.evolution]);
 }
 return table('Round '+r.round+' · '+list(r.scores),entries);
}
function eventBoard(events,last,factions){
 const played=[[],[]], attempts=[null,null];
 for(const e of events){
   if(e.round!==last.round)continue;
   if(e.kind==='infiltration'&&e.side!=null)attempts[e.side]=e;
   if(e.kind==='deploy'&&e.side!=null){
    const attempt=attempts[e.side],other=played[1-e.side];
    if(attempt&&e.rank===attempt.otherRank&&other[attempt.slot]===attempt.otherRank)other[attempt.slot]=2;
    attempts[e.side]=null;
    played[e.side][e.slot??played[e.side].length]=e.rank;
   }
   if(e===last)break;
 }
 const board=tag('div',undefined,'replay-field');
 for(let i=0;i<2;i++){
  const lane=tag('div');lane.append(tag('small',(displayFaction(factions?.[i])||'Side '+(i+1))));
  const cards=tag('div',undefined,'replay-cards');
  for(const r of played[i].length?played[i]:[null])cards.append(tag('b',r==null?'—':label(r)));
  lane.append(cards);board.append(lane);
 }
 return board;
}
function describeEvent(e,prev){
 const lines=[['Time into match',time(e.ms)],['Round',e.round],['Stage',e.phase||'—'],['Actor',e.side==null?'Game':('Side '+(e.side+1))]];
 if(e.rank!=null)lines.push(['Card',label(e.rank)]);
 if(e.otherRank!=null)lines.push(['Target',label(e.otherRank)]);
 if(e.slot!=null)lines.push(['Slot',e.slot+1]);
 if(e.ability)lines.push(['Ability',ability(e.ability)]);
 if(e.cost!=null)lines.push(['Spent CP',e.cost]);
 lines.push(['CP',list(e.cp)],['HP',list(e.hp)],['Hand sizes',list(e.handCount)],['Deck sizes',list(e.deckCount)],['Discard sizes',list(e.discardCount)]);
 if(prev?.ms!=null&&e.ms!=null)lines.push(['Since previous event',Math.max(0,e.ms-prev.ms)/1000+' s']);
 return lines;
}
function exportJson(data,key){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const a=tag('a');a.href=url;a.download='suits-replay-'+key+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function installReplayRoom({getApi,onError}){
 let serial=0,data=null,active=null,replay=null,index=0,round='all';
 const listBox=el('replay-list'),reader=el('replay-reader'),reports=el('replay-flags'),status=el('replay-status');
 const visible=()=>!el('room').hidden;
 const same=(a,b)=>a.kind===b.kind&&a.key===b.key&&(a.token??null)===(b.token??null);
 function reset(){serial++;data=active=replay=null;listBox.replaceChildren();reports.replaceChildren();reader.replaceChildren();status.textContent='';}
 function displayList(){
  if(!data)return;
  const scope=el('replay-scope').value, q=el('replay-search').value.trim().toLowerCase();
  const rows=data.matches.filter(m=>(scope==='all'||m.kind===scope)&&(!q||[m.faction,m.opponent,displayFaction(m.faction),displayFaction(m.opponent),m.tester,m.version,m.key].filter(Boolean).join(' ').toLowerCase().includes(q)));
  listBox.replaceChildren(...rows.map(m=>{
    const button=tag('button',(displayFaction(m.faction)||'Unknown')+' vs '+(displayFaction(m.opponent)||'Unknown'));button.type='button';
    button.append(tag('small',[m.kind==='pvp'?'PvP':'Solo',m.tester,m.outcome,m.version?'v'+m.version:null,m.detailed?'Timeline':'Round summary',new Date(m.at).toLocaleDateString()].filter(Boolean).join(' · ')));
    button.addEventListener('click',()=>void open(m));
    return button;
  }));
  status.textContent=rows.length+' recent matches shown · '+rows.filter(m=>m.detailed).length+' with full timelines.';
 }
 async function refresh(){
  if(!visible())return;
  const ticket=++serial;status.textContent='Loading match history…';
  try{
    const d=await getApi().devRoom({action:'replays'});if(ticket!==serial||!visible())return;
    data=d;displayList();
    reports.replaceChildren(...(d.flags.length?d.flags.map(f=>{
      const pane=tag('article',undefined,'ticket');
      const b=tag('button','Open flagged match');b.type='button';b.onclick=()=>void open(f);
      pane.append(tag('b',f.category+' · '+(f.tester||'Playtester')),tag('p',f.note),
        tag('small',[f.version?'v'+f.version:null,new Date(f.created_at).toLocaleString()].filter(Boolean).join(' · ')),b);
      return pane;
    }):[tag('p','No matches flagged yet.','muted')]));
  }catch(e){if(ticket===serial&&visible()&&!onError(e))status.textContent=e.message||'Could not load replays.';}
 }
 async function open(item){
  if(!visible())return;
  const ticket=++serial;reader.replaceChildren(tag('p','Loading replay…'));
  try{
   const r=await getApi().devRoom({action:'replay',kind:item.kind,key:item.key,token:item.token});
   if(ticket!==serial||!visible())return;
   active=item;replay=r.replay;index=0;round='all';displayReplay();reader.scrollIntoView({block:'start'});
  }catch(e){if(ticket===serial&&visible()&&!onError(e))reader.replaceChildren(tag('p',e.message||'Could not load replay.'));}
 }
 function displayReplay(){
  const r=replay;
  if(!r||!active)return;
  const dataRow=[r.mode,r.version?'v'+r.version:null,r.difficulty,r.surface,r.durationMs==null?null:time(r.durationMs),
    r.endReason||null,r.winner===0?'Side 1 won':r.winner===1?'Side 2 won':r.winner===-1?'Draw':null].filter(Boolean).join(' · ');
  const exportBtn=tag('button','Download JSON');exportBtn.type='button';exportBtn.onclick=()=>exportJson(r,active.key);
  reader.replaceChildren(tag('h3',list(r.factions?.map(displayFaction))),tag('p',dataRow,'muted'),exportBtn);
  const flagged=data?.flags?.filter(f=>same(f,active))||[];
  if(flagged.length)reader.append(tag('p',flagged.length+' report'+(flagged.length===1?'':'s')+' attached.','muted'));
  if(r.builds?.some(Boolean)||r.tier?.some(Boolean)||r.medalIds?.length){
   const detail=table('Match setup and awards',[['Client builds',list(r.builds)],['Alien tiers',list(r.tier)],['Starting HP',r.startingHp??'—'],['Medals',r.medalIds.join(', ')||'—']]);
   reader.append(detail);
  }
  if(r.events.length){
   const bar=tag('div',undefined,'replay-controls'), prev=tag('button','‹ Previous'), next=tag('button','Next ›'), picker=tag('select');
   const any=tag('option','All rounds');any.value='all';picker.append(any);picker.setAttribute('aria-label','Timeline round');
   for(const n of [...new Set(r.events.map(e=>e.round))].sort((a,b)=>a-b)){const o=tag('option','Round '+n);o.value=String(n);picker.append(o);}
   picker.value=round;picker.onchange=()=>{round=picker.value;index=0;displayReplay();el('replay-filter-round')?.focus();};picker.id='replay-filter-round';
   const seq=r.events.filter(e=>round==='all'||String(e.round)===round),ev=seq[index];
   prev.type=next.type='button';prev.disabled=index===0;next.disabled=index===seq.length-1;
   const when=(inc,id)=>()=>{index+=inc;displayReplay();el(id)?.focus();};
   prev.id='replay-prev';next.id='replay-next';
   prev.onclick=when(-1,prev.id);next.onclick=when(1,next.id);
   bar.append(picker,prev,next);
   const current=tag('section',undefined,'ticket');current.append(tag('b',(index+1)+' / '+seq.length+' · '+(names[ev.kind]||ev.kind)),
    eventBoard(r.events,ev,r.factions),table('Event details',describeEvent(ev,seq[index-1])));
   current.querySelector('details').open=true;
   const range=tag('input');range.type='range';range.min='0';range.max=String(seq.length-1);range.value=String(index);range.setAttribute('aria-label','Timeline position');
   range.onchange=()=>{index=Number(range.value);displayReplay();};reader.append(bar,range,current);
  }else reader.append(tag('p','This match predates card-by-card recording. Its saved rounds are shown below.','muted'));
  reader.append(...r.rounds.map(roundBreakdown));
 }
 el('replay-refresh').onclick=()=>void refresh();
 el('replay-search').addEventListener('input',displayList);
 el('replay-scope').addEventListener('change',displayList);
 return {refresh,reset};
}
