import {accounts} from './accounts-v070.mjs?v=1197';
import {serializedCardMarkup} from './collection-base-decks-v1188.mjs?v=1201';
import {renderCardLegacy} from './card-legacy-v1174.mjs';
import {TRADE_TABS,canonicalCard,printedRank,cardLabel,ownedOptions,prepareOffer,availableActions,statusLabel,actionLabel,countIncoming} from './trading-table-v1176.mjs?v=1201';
const $=id=>document.getElementById(id),api=accounts(localStorage,()=>{});
const el=(tag,cls='',txt='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=='')n.textContent=txt;return n};
const button=(label,click,cls='')=>{const b=el('button',cls,label);b.type='button';b.onclick=click;return b};
const status=(message='',error=false)=>{$('trade-status').textContent=message;$('trade-status').dataset.error=String(error)};
const displayDate=value=>{const t=new Date(value);return Number.isFinite(t.getTime())?t.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'—'};
let tab='trade',me=null,players=[],offers=[],owned=[],remote=[],remoteFor='',draft={recipient:'',offered:'',requested:''},loading=false,busy=false,remoteToken=0,detailToken=0,refreshToken=0,initialized=false,history=[],historyMore=false,historyLoaded=false,historyBusy=false,confirmResolve=null;
const requestedTab=new URLSearchParams(location.search).get('tab');if(TRADE_TABS.some(([k])=>k===requestedTab))tab=requestedTab;
const requestedPlayer=new URLSearchParams(location.search).get('player');if(requestedPlayer)draft.recipient=requestedPlayer;
const pending=()=>offers.filter(x=>x.status==='pending');
const own=()=>ownedOptions(owned,offers);
const activeCard=card=>owned.some(c=>c.card_id===card?.card_id);
function makeSelect(title,placeholder,options,value,callback){
 const label=el('label','trade-field',title),select=el('select');select.setAttribute('aria-label',title);
 const blank=el('option','',placeholder);blank.value='';select.append(blank);
 for(const o of options){const opt=el('option','',o.label);opt.value=o.value;opt.disabled=!!o.disabled;select.append(opt)}
 select.value=options.some(o=>o.value===value&&!o.disabled)?value:'';
 select.disabled=busy;select.onchange=()=>callback(select.value);label.append(select);return label;
}
function tabs(){
 $('trade-tabs').replaceChildren(...TRADE_TABS.map(([key,label])=>{
  const b=button(label,()=>{if(busy)return;tab=key;status();if(key==='gift')draft.requested='';render();if(key==='history'&&!historyLoaded)void fetchHistory(true);if(key==='trade'&&draft.recipient&&remoteFor!==draft.recipient)void selectRecipient(draft.recipient)});
  b.setAttribute('aria-pressed',String(key===tab));b.disabled=busy;
  if(key==='offers'&&countIncoming(offers))b.append(el('span','tab-count',String(countIncoming(offers))));return b;
 }));
}
function art(c,{inspect=true}={}){
 const v=canonicalCard(c);const wrap=el('div');
 if(!v){wrap.append(el('div','trade-placeholder','Select a card'));return wrap}
 const box=el('div','trade-art');box.innerHTML=serializedCardMarkup(printedRank(v),v.faction,'','',v);const card=box.querySelector('button');card.type='button';card.disabled=!inspect;card.removeAttribute('data-action');card.setAttribute('aria-label','Inspect '+cardLabel(v));if(inspect)card.onclick=()=>void inspectCard(v);
 wrap.append(box,el('p','trade-card-caption',cardLabel(v)),el('div','trade-serial',v.card_id));return wrap;
}
function pair(left,right,leftLabel,rightLabel,gift=false,inspect=true){
 const grid=el('div','trade-pair'),a=el('div','trade-side'),b=el('div','trade-side');
 a.append(el('div','trade-side-title',leftLabel),art(left,{inspect}));
 b.append(el('div','trade-side-title',rightLabel),gift?el('div','trade-placeholder','Gift · no return card'):art(right,{inspect}));
 grid.append(a,el('span','exchange-mark',gift?'→':'⇄'),b);return grid;
}
async function inspectCard(c){
 const v=canonicalCard(c);if(!v)return;const token=++detailToken;
 $('inspect-title').textContent=cardLabel(v);
 $('inspect-card').replaceChildren(art(v,{inspect:false}));$('inspect-legacy').replaceChildren(el('p','muted','Loading card legacy…'));$('inspect-history').replaceChildren();
 if(!$('trade-inspect').open)$('trade-inspect').showModal();
 try{
  const data=await api.tradeCardLegacy(v);if(token!==detailToken||!$('trade-inspect').open)return;
  renderCardLegacy($('inspect-legacy'),$('inspect-history'),data);
 }catch(e){if(token===detailToken)$('inspect-legacy').replaceChildren(el('p','muted',activeCard(v)?'Card legacy unavailable. Try again.':'Combat legacy is visible to both commanders once a direct offer is sent.'))}
}
$('inspect-close').onclick=()=>$('trade-inspect').close();
$('trade-inspect').addEventListener('close',()=>{detailToken++});
function confirmAction(title,message,verb){
 return new Promise(resolve=>{
  if(confirmResolve){confirmResolve(false);confirmResolve=null}
  confirmResolve=resolve;$('confirm-title').textContent=title;$('confirm-message').textContent=message;$('confirm-yes').textContent=verb;$('trade-confirm').showModal();
 });
}
function settleConfirm(answer){const r=confirmResolve;confirmResolve=null;if($('trade-confirm').open)$('trade-confirm').close();r?.(answer)}
$('confirm-no').onclick=()=>settleConfirm(false);$('confirm-yes').onclick=()=>settleConfirm(true);
$('trade-confirm').addEventListener('cancel',e=>{e.preventDefault();settleConfirm(false)});
async function selectRecipient(name){
 const token=++remoteToken;draft.recipient=name;draft.requested='';remote=[];remoteFor='';render();
 if(!name||tab==='gift')return;
 status('Loading '+name+'’s collectible cards…');
 try{const d=await api.tradingTable('inventory',{player:name});if(token!==remoteToken||draft.recipient!==name)return;remote=(d?.cards||[]).map(canonicalCard).filter(Boolean);remoteFor=name;status(remote.length?'':'This commander has no collectible cards.');render()}catch(e){if(token===remoteToken){status(e.message,true);render()}}
}
function compose(kind){
 const gift=kind==='gift',panel=el('section','trade-panel');
 panel.append(el('h2','',gift?'SEND A GIFT':'PROPOSE A TRADE'),el('p','',gift?'Choose a card and a commander. Your card moves only when they accept.':'Choose one of your cards and the card you want in return.'));
 panel.append(makeSelect('Commander','Select a commander',players.map(p=>({value:p,label:p})),draft.recipient,name=>void selectRecipient(name)));
 const available=own();const choices=available.map(c=>({value:c.card_id,label:cardLabel(c)+(c.reserved?' · Offer pending':''),disabled:c.reserved}));
 const selected=available.find(c=>c.card_id===draft.offered&&!c.reserved);
 if(!selected)draft.offered='';
 const other=remoteFor===draft.recipient?remote:[];
 const requested=other.find(c=>c.card_id===draft.requested);
 if(!requested)draft.requested='';
 panel.append(makeSelect('Your card','Select your card',choices,draft.offered,value=>{draft.offered=value;render()}));
 if(!gift)panel.append(makeSelect('Requested card',draft.recipient?'Select their card':'Choose a commander first',other.map(c=>({value:c.card_id,label:cardLabel(c)})),draft.requested,value=>{draft.requested=value;render()}));
 panel.append(pair(selected,requested,'YOU SEND',gift?'YOU RECEIVE':'YOU RECEIVE',gift));
 const send=button(gift?'SEND GIFT OFFER':'SEND TRADE OFFER',()=>void sendOffer(kind),'primary trade-submit');
 send.disabled=busy||!draft.recipient||!selected||!gift&&!requested;
 panel.append(send,el('p','trade-warning','Offers expire after 7 days. A transferred card keeps its original ID, foil and combat legacy. If an explicitly equipped card leaves your collection, that slot uses a standard card.'));
 return panel;
}
async function sendOffer(kind){
 if(busy)return;let payload;
 try{payload=prepareOffer({id:crypto.randomUUID(),kind,recipient:draft.recipient,offered:draft.offered,requested:kind==='gift'?null:draft.requested},own(),remote,players)}catch(e){status(e.message,true);return}
 const gift=kind==='gift';
 if(!await confirmAction(gift?'Send this gift?':'Send this trade offer?',(gift?'Gift to ':'Trade with ')+payload.recipient+'\n\nYou send: '+payload.offered+'\n'+(gift?'You receive nothing.':'You receive: '+payload.requested)+'\n\nNo cards move until the other commander accepts.','Send offer'))return;
 busy=true;render();status('Sending offer…');
 try{const response=await api.tradingTable('create',payload);if(!response.ok)throw Error(response.message||'Offer could not be sent');draft={recipient:'',offered:'',requested:''};remote=[];remoteFor='';tab='offers';await refresh(false);status('Offer sent. Waiting for acceptance.')}catch(e){status(e.message,true)}finally{busy=false;render()}
}
function offerRow(o,{historyOnly=false}={}){
 const row=el('article','offer-row'),head=el('div','offer-head'),names=el('div'),badge=el('span','offer-status',statusLabel(o.status));
 const incoming=o.direction==='incoming';names.append(el('strong','',(o.kind==='gift'?'Gift':'Trade')+' '+(incoming?'from '+o.sender:'to '+o.recipient)),el('small','',displayDate(o.created_at)));badge.dataset.status=o.status;head.append(names,badge);row.append(head);
 const left=incoming?o.requested:o.offered,right=incoming?o.offered:o.requested;
 // Gifts have only one transfer; keep the direction labels explicit.
 if(o.kind==='gift'){
  const p=el('div','trade-pair'),a=el('div','trade-side'),b=el('div','trade-side');
  if(incoming){a.append(el('div','trade-side-title','YOU SEND'),el('div','trade-placeholder','Nothing'));b.append(el('div','trade-side-title','YOU RECEIVE'),art(o.offered,{inspect:!historyOnly||activeCard(o.offered)}))}
  else{a.append(el('div','trade-side-title','YOU SEND'),art(o.offered,{inspect:!historyOnly||activeCard(o.offered)}));b.append(el('div','trade-side-title','YOU RECEIVE'),el('div','trade-placeholder','Nothing'))}
  p.append(a,el('span','exchange-mark',incoming?'←':'→'),b);row.append(p)
 }else row.append(pair(left,right,'YOU SEND','YOU RECEIVE',false,!historyOnly));
 if(!historyOnly&&o.status==='pending'){
  const acts=el('div','offer-actions');for(const action of availableActions(o)){const b=button(actionLabel(action),()=>void resolveOffer(o,action),action==='accept'?'primary':'');b.disabled=busy;acts.append(b)}row.append(acts,el('small','offer-date','Expires '+displayDate(o.expires_at)));
 }else if(o.resolved_at)row.append(el('small','offer-date',statusLabel(o.status)+' · '+displayDate(o.resolved_at)));
 return row;
}
async function resolveOffer(o,action){
 if(busy||!availableActions(o).includes(action))return;
 const accepting=action==='accept',gift=o.kind==='gift',verb=actionLabel(action);
 const message=accepting?(gift?'You receive '+o.offered.card_id+'. Nothing leaves your collection.':'You send '+o.requested.card_id+' and receive '+o.offered.card_id+'.')+'\n\nThe card transfer cannot be undone.':verb+' this '+(gift?'gift':'trade')+'? Ownership will not change.';
 if(!await confirmAction(accepting?'Accept '+(gift?'gift':'trade')+'?':verb+'?',message,verb))return;
 busy=true;render();status('Updating offer…');
 try{const r=await api.tradingTable(action,{id:o.id});historyLoaded=false;await refresh(false);if(!r.ok){status(r.message||'Offer is no longer available.',true);return}status(action==='accept'?'Transfer complete. Your collection has been updated.':action==='decline'?'Offer declined.':'Offer cancelled.')}catch(e){status(e.message,true)}finally{busy=false;render()}
}
function offersPage(){
 const outer=el('div'),incoming=pending().filter(o=>o.direction==='incoming'),outgoing=pending().filter(o=>o.direction==='outgoing');
 for(const [name,data] of [['INCOMING',incoming],['SENT',outgoing]]){
  const section=el('section','trade-panel');section.append(el('h2','',name+' · '+data.length));if(!data.length)section.append(el('p','empty-state',name==='INCOMING'?'No incoming offers.':'No open outgoing offers.'));for(const o of data)section.append(offerRow(o));outer.append(section)
 }return outer;
}
async function fetchHistory(reset=false){
 if(historyBusy)return;historyBusy=true;
 if(reset){history=[];historyLoaded=false}
 render();
 try{const d=await api.tradingTable('history',{offset:history.length}),list=Array.isArray(d?.offers)?d.offers:[];history.push(...list.slice(0,30));historyMore=list.length>30;historyLoaded=true;status()}catch(e){status(e.message,true)}finally{historyBusy=false;render()}
}
function historyPage(){
 const section=el('section','trade-panel');section.append(el('h2','','TRADE HISTORY'));
 if(historyBusy&&!history.length)section.append(el('p','empty-state','Loading history…'));else if(!history.length)section.append(el('p','empty-state','No completed or resolved offers yet.'));
 for(const o of history)section.append(offerRow(o,{historyOnly:true}));
 if(historyMore){const b=button(historyBusy?'Loading…':'Load more',()=>void fetchHistory(),'history-more');b.disabled=historyBusy;section.append(b)}return section;
}
function marketplace(){const p=el('section','trade-panel');p.append(el('span','market-lock','COMING LATER'),el('h2','','MARKETPLACE'),el('p','','Card listings and purchases will open after the SUITS currency economy is designed. Direct trades and gifts are available now.'));return p}
function render(){
 tabs();const content=$('trade-content');content.replaceChildren();
 if(!initialized){if(!loading){const link=el('a','back-link','Sign in to SUITS ›');link.href='./accounts-v070.html';content.append(link)}return}
 
 content.append(tab==='trade'||tab==='gift'?compose(tab):tab==='offers'?offersPage():tab==='history'?historyPage():marketplace());
}
async function refresh(showStatus=true){
 loading=true;const token=++refreshToken;$('refresh').disabled=true;if(showStatus)status('Refreshing Trading Table…');
 try{
  const [d,c]=await Promise.all([api.tradingTable('overview'),api.collectibleCards()]);if(token!==refreshToken)return;
  if(!d?.me||!c?.uid)throw Error('Sign in to SUITS to trade cards.');
  if(me&&me!==d.me){draft={recipient:'',offered:'',requested:''};remote=[];remoteFor='';remoteToken++;history=[];historyLoaded=false;initialized=false}
  me=d.me;players=Array.isArray(d.players)?d.players:[];offers=Array.isArray(d.offers)?d.offers:[];owned=Array.isArray(c.cards)?c.cards:[];
  if(!players.includes(draft.recipient)){draft.recipient='';draft.requested='';remote=[];remoteFor=''}
  $('account-name').textContent=me+' · '+owned.length+' collectible cards';initialized=true;if(showStatus)status();
 }catch(e){if(token===refreshToken){if(!initialized)$('account-name').textContent='Trading Table unavailable';status(e.message,true)}}finally{if(token===refreshToken){loading=false;$('refresh').disabled=false;render()}}
}
$('refresh').onclick=()=>{if(!busy){historyLoaded=false;void refresh().then(()=>{if(tab==='history')void fetchHistory(true)})}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy&&initialized)void refresh(false)});
window.addEventListener('storage',e=>{if(e.key==='suits.cloud.session.v1'){detailToken++;remoteToken++;refreshToken++;initialized=false;owned=[];offers=[];history=[];remote=[];players=[];location.reload()}});
setInterval(()=>{if(!document.hidden&&!busy&&initialized&&tab==='offers'&&!$('trade-inspect').open&&!$('trade-confirm').open)void refresh(false)},15000);
render();await refresh();if(tab==='history'&&initialized)void fetchHistory(true);if(tab==='trade'&&draft.recipient)void selectRecipient(draft.recipient);
