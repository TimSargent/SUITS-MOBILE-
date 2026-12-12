import {installEngagement} from './dev-room-engagement-v1082.mjs';
import {installPlayerSnapshots} from './dev-room-player-snapshots-v1113.mjs';
import {installReplayRoom} from './dev-room-replay-v1113.mjs';
import {displayFaction} from './faction-display-v1113.mjs';
import {accounts} from './accounts-v070.mjs?v=1039';
export function humanAiBalance(matchups=[]){
 const humans=['Diamonds','Verd','Afton Down','Boffin'];
 const rows=humans.map(faction=>({faction,matches:0,wins:0,losses:0,draws:0}));
 for(const m of matchups){if(!humans.includes(m.faction)||!humans.includes(m.opponent))continue;const row=rows.find(x=>x.faction===m.opponent);row.matches+=Number(m.matches)||0;row.wins+=Number(m.losses)||0;row.losses+=Number(m.wins)||0;row.draws+=Number(m.draws)||0;}
 return rows;
}
const $=id=>document.getElementById(id);
let api=accounts(localStorage,()=>{});
const fmt=new Intl.NumberFormat();
let generation=0,snapshotBusy=false,asking=false,history=[],queueReady=false,queueBusy=false,ticketBusy=false,requestId=null,requestKey='';
const n=x=>fmt.format(Number(x)||0);
function row(values){const tr=document.createElement('tr');for(const val of values){const td=document.createElement('td');td.textContent=val;tr.append(td)}return tr}
function mode(m){$('chat-mode').textContent=m==='ai'?'AI enabled · rules, design notes and live stats':'Quick answers · AI not connected'}
function add(who,text){
  const message=document.createElement('p');
  message.className='message'+(who==='You'?' you':'');
  const by=document.createElement('span');by.className='speaker';by.textContent=who;
  message.append(by,document.createTextNode(text));$('chat-log').append(message);
  $('chat-log').scrollTop=$('chat-log').scrollHeight;
}
function clear(){
  history=[];$('question').value='';$('copy-chat').disabled=true;$('chat-log').replaceChildren();$('chat-status').textContent='';
  add('Ask SUITS','Ask me about the playtest numbers or the rules currently in the game.');
}
function gate(title,detail,{signin=false,retry=false}={}){
  replayRoom.reset();playerSnapshots.reset();engagement.reset();
  generation++;snapshotBusy=false;asking=false;history=[];queueReady=false;queueBusy=false;ticketBusy=false;requestId=null;requestKey='';
  $('room').hidden=true;$('gate').hidden=false;$('gate-title').textContent=title;$('gate-text').textContent=detail;
  $('signin').hidden=!signin;$('retry').hidden=!retry;
  for(const id of ['factions','side-factions','side-matchups','individual-matchups','human-ai-balance','founders','chat-log','request-list'])$(id).replaceChildren();
  for(const id of ['verified','names','solo','solo-week','pvp','forfeits','straight','straight-wins','asof','dash-error','chat-status','chat-mode','request-status','queue-status'])$(id).textContent='';
  $('request-form').reset();$('copy-chat').disabled=true;$('refresh-requests').disabled=false;$('send-request').disabled=false;
  $('question').value='';$('refresh').disabled=false;$('send').disabled=false;$('clear').disabled=false;
}
function accessError(e){
  if(e.status===401){gate('Sign in to continue','Use your existing SUITS account, then return to the Dev Room.',{signin:true,retry:true});return true}
  if(e.status===403){gate('Private Dev Room','This room is only for the two approved SUITS accounts.',{signin:true});return true}
  return false;
}
function paint(s,m){
  $('asof').textContent='Checked '+new Date(s.asOf).toLocaleString();
  $('verified').textContent=n(s.verifiedAccounts);$('names').textContent=n(s.claimedNames)+' screen names claimed';
  $('solo').textContent=n(s.soloMatches);$('solo-week').textContent=n(s.soloLast7Days)+' in the last 7 days';
  $('pvp').textContent=n(s.multiplayerResults);$('forfeits').textContent=n(s.multiplayerForfeits)+' by forfeit or disconnect';
  $('straight').textContent=n(s.smallStraightAwards);$('straight-wins').textContent=n(s.smallStraightRoundWins)+' of those won the round';
  const record=x=>[n(x.matches),n(x.wins)+'/'+n(x.losses??0)+'/'+n(x.draws??0),x.matches?(100*x.wins/x.matches).toFixed(1)+'%':'—'];
  $('factions').replaceChildren(...s.soloByFaction.map(x=>row([displayFaction(x.faction),...record(x)])));
  $('side-factions').replaceChildren(...(s.soloBySide||[]).map(x=>row([x.side,...record(x)])));
  $('side-matchups').replaceChildren(...(s.soloBySideMatchup||[]).map(x=>row([x.side+' vs '+x.enemy,...record(x)])));
  $('individual-matchups').replaceChildren(...(s.soloByMatchup||[]).map(x=>row([displayFaction(x.faction)+' vs '+displayFaction(x.opponent),...record(x)])));
  $('human-ai-balance').replaceChildren(...humanAiBalance(s.soloByMatchup||[]).map(x=>row([displayFaction(x.faction),...record(x)])));
  $('founders').replaceChildren(...s.founders.map(x=>row([x.name,n(x.soloMatches),n(x.multiplayerResults)])));
  mode(m);
}
async function refresh(){
  if(snapshotBusy)return;snapshotBusy=true;const rev=generation;$('refresh').disabled=true;
  try{
    const {stats,mode:m}=await api.devRoom({action:'snapshot'});if(rev!==generation)return;
    paint(stats,m);
    const entering=$('room').hidden;if(entering)clear();
    $('room').hidden=false;if(entering)void replayRoom.refresh();void playerSnapshots.load(0);void engagement.load();$('gate').hidden=true;$('dash-error').hidden=true;if(!queueReady)void refreshQueue();
  }catch(e){
    if(rev!==generation||accessError(e))return;
    if($('room').hidden)gate('Could not load the Dev Room','Check your connection, then try again.',{retry:true});
    else{$('dash-error').textContent='Could not refresh. Showing the last successful check.';$('dash-error').hidden=false}
  }finally{if(rev===generation){snapshotBusy=false;$('refresh').disabled=false}}
}
async function ask(question){
 if(asking||$('room').hidden||!question.trim())return;
 const rev=generation;asking=true;$('send').disabled=true;$('clear').disabled=true;$('chat-status').textContent='Checking…';
 add('You',question);$('question').value='';
 try{
   const result=await api.devRoom({action:'ask',question,history:history.slice(-8)});if(rev!==generation)return;
   add(result.mode==='ai'?'Ask SUITS':'Quick answer',result.answer);
   history.push({role:'user',content:question},{role:'assistant',content:result.answer});
   history=history.slice(-8);$('copy-chat').disabled=false;$('chat-status').textContent='';
 }catch(e){if(rev===generation&&!accessError(e))$('chat-status').textContent=e.message||'Could not answer. Try again.'}
 finally{if(rev===generation){asking=false;$('send').disabled=false;$('clear').disabled=false}}
}
$('ask').addEventListener('submit',e=>{e.preventDefault();void ask($('question').value.trim())});
$('prompts').addEventListener('click',e=>{const b=e.target.closest('button');if(b)void ask(b.textContent)});
$('refresh').onclick=refresh;$('retry').onclick=refresh;$('clear').onclick=clear;
addEventListener('storage',e=>{if(e.key!=='suits.cloud.session.v1'&&e.key!==null)return;const uid=v=>{try{return JSON.parse(v)?.user?.id}catch{return null}};
  if(e.key===null||uid(e.oldValue)!==uid(e.newValue)){gate('Checking access','Verifying your SUITS account…');api=accounts(localStorage,()=>{});void refresh()}
});
addEventListener('pagehide',()=>gate('Checking access','Verifying your SUITS account…'));
addEventListener('pageshow',e=>{if(e.persisted){gate('Checking access','Verifying your SUITS account…');api=accounts(localStorage,()=>{});void refresh()}});
const replayRoom=installReplayRoom({getApi:()=>api,onError:accessError});
const playerSnapshots=installPlayerSnapshots({getApi:()=>api,onError:accessError});
const engagement=installEngagement({getApi:()=>api,onError:accessError});
void refresh();

const statuses={new:'New',planned:'Planned',declined:'Not planned',done:'Done'};
const categories={bug:'Bug',balance:'Balance',feature:'Feature',polish:'UI polish'};
function tag(type,text,klass){
  const node=document.createElement(type);
  if(klass)node.className=klass;
  if(text!==undefined)node.textContent=text;
  return node;
}
function reviewForm(ticket){
  const form=tag('form',undefined,'review-controls'),status=tag('select'),note=tag('textarea');
  form.setAttribute('aria-label','Review '+ticket.title);
  for(const [value,text] of Object.entries(statuses)){
    const option=tag('option',text);option.value=value;status.append(option);
  }
  status.value=ticket.status;
  note.rows=2;note.maxLength=500;note.value=ticket.reviewNote||'';
  const statusLabel=tag('label','Review status');statusLabel.append(status);
  const noteLabel=tag('label','Note to the requester (optional)');noteLabel.append(note);
  const submit=tag('button','Save review');submit.type='submit';
  const msg=tag('p','','muted');msg.setAttribute('role','status');form.append(statusLabel,noteLabel,submit,msg);
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(submit.disabled)return;submit.disabled=true;
    const rev=generation;msg.textContent='Saving…';
    try{
      await api.devRoom({action:'reviewRequest',id:ticket.id,version:ticket.version,status:status.value,note:note.value.trim()});
      if(rev!==generation)return;
      await refreshQueue('Review saved.');
    }catch(e){
      if(rev===generation)msg.textContent=e.message||'Could not save review.';
    }finally{if(rev===generation)submit.disabled=false}
  });
  return form;
}
function ticketCard(ticket,canReview){
  const card=tag('details',undefined,'ticket');card.dataset.ticketId=ticket.id;
  const summary=tag('summary'), title=tag('h4',ticket.title), meta=tag('span',undefined,'ticket-meta');
  const state=tag('span',statuses[ticket.status]||'Unknown','ticket-status');
  meta.append(state,document.createTextNode(' · '+(categories[ticket.category]||'Request')+' · '+ticket.author+' · '+new Date(ticket.createdAt).toLocaleDateString()));
  summary.append(title,meta);card.append(summary,tag('p',ticket.description));
  if(ticket.reviewNote)card.append(tag('p','Review note: '+ticket.reviewNote,'muted'));
  if(canReview)card.append(reviewForm(ticket));
  return card;
}
async function refreshQueue(success=''){
  if(queueBusy||$('room').hidden)return;
  queueBusy=true;const rev=generation;$('refresh-requests').disabled=true;
  $('queue-status').textContent='Loading requests…';
  try{
    const data=await api.devRoom({action:'getRequests'});if(rev!==generation)return;
    queueReady=true;$('queue-title').textContent=data.canReview?'Review queue':'My requests';
    const opened=new Set([...$('request-list').querySelectorAll('details[open]')].map(x=>x.dataset.ticketId));
    $('request-list').replaceChildren(...data.tickets.map(ticket=>{
      const card=ticketCard(ticket,data.canReview);card.open=opened.has(ticket.id);return card;
    }));
    $('queue-status').textContent=success||(!data.tickets.length?'No requests yet.':n(data.tickets.length)+' shown · '+n(data.tickets.filter(t=>t.status==='new').length)+' new');
  }catch(e){
    if(rev===generation&&!accessError(e))$('queue-status').textContent=e.message||'Could not load requests.';
  }finally{if(rev===generation){queueBusy=false;$('refresh-requests').disabled=false}}
}
$('refresh-requests').onclick=()=>void refreshQueue();
$('request-form').addEventListener('submit',async e=>{
  e.preventDefault();if(ticketBusy||$('room').hidden)return;
  const category=$('request-category').value,title=$('request-summary').value.trim(),description=$('request-description').value.trim();
  if(title.length<3||description.length<10){$('request-status').textContent='Add a short title and at least 10 characters of detail.';return}
  const key=JSON.stringify([category,title,description]);
  if(!requestId||key!==requestKey){requestId=crypto.randomUUID();requestKey=key}
  ticketBusy=true;const rev=generation;$('send-request').disabled=true;$('request-status').textContent='Submitting…';
  try{
    await api.devRoom({action:'submitRequest',clientId:requestId,category,title,description});
    if(rev!==generation)return;
    requestId=null;requestKey='';$('request-form').reset();$('request-status').textContent='Request submitted for review.';
    await refreshQueue();
  }catch(e){if(rev===generation&&!accessError(e))$('request-status').textContent=e.message||'Could not submit request.'}
  finally{if(rev===generation){ticketBusy=false;$('send-request').disabled=false}}
});
$('copy-chat').addEventListener('click',()=>{
  const prompt=history.findLast(message=>message.role==='user');
  const answer=history.findLast(message=>message.role==='assistant');
  if(!prompt||!answer)return;
  const title=$('request-summary'),body=$('request-description');
  const draft='From Ask SUITS\nPrompt: '+prompt.content+'\n\nSuggested notes: '+answer.content;
  if(body.value.trim()){
    if(!confirm('Replace the current request details with this chat draft?'))return;
  }
  if(!title.value)title.value=prompt.content.replace(/\s+/g,' ').slice(0,100);
  body.value=draft.slice(0,2400);
  $('request-status').textContent='Draft only. Review and edit before submitting.';
  $('change-requests').scrollIntoView({block:'start'});
  title.focus({preventScroll:true});
});
