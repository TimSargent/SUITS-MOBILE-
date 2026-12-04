import {accounts} from './accounts-v070.mjs?v=1038';
const $=id=>document.getElementById(id);
let api=accounts(localStorage,()=>{});
const fmt=new Intl.NumberFormat();
let generation=0,snapshotBusy=false,asking=false,history=[];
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
  history=[];$('question').value='';$('chat-log').replaceChildren();$('chat-status').textContent='';
  add('Ask SUITS','Ask me about the playtest numbers or the rules currently in the game.');
}
function gate(title,detail,{signin=false,retry=false}={}){
  generation++;snapshotBusy=false;asking=false;history=[];
  $('room').hidden=true;$('gate').hidden=false;$('gate-title').textContent=title;$('gate-text').textContent=detail;
  $('signin').hidden=!signin;$('retry').hidden=!retry;
  for(const id of ['factions','founders','chat-log'])$(id).replaceChildren();
  for(const id of ['verified','names','solo','solo-week','pvp','forfeits','straight','straight-wins','asof','dash-error','chat-status','chat-mode'])$(id).textContent='';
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
  $('factions').replaceChildren(...s.soloByFaction.map(x=>row([x.faction,n(x.matches),n(x.wins)])));
  $('founders').replaceChildren(...s.founders.map(x=>row([x.name,n(x.soloMatches),n(x.multiplayerResults)])));
  mode(m);
}
async function refresh(){
  if(snapshotBusy)return;snapshotBusy=true;const rev=generation;$('refresh').disabled=true;
  try{
    const {stats,mode:m}=await api.devRoom({action:'snapshot'});if(rev!==generation)return;
    paint(stats,m);
    if($('room').hidden)clear();
    $('room').hidden=false;$('gate').hidden=true;$('dash-error').hidden=true;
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
   history=history.slice(-8);$('chat-status').textContent='';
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
void refresh();
