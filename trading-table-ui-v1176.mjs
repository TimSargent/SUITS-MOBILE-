import {accounts} from './accounts-v070.mjs?v=1197';
import {serializedCardMarkup} from './collection-base-decks-v1188.mjs?v=1201';
import {renderCardLegacy} from './card-legacy-v1174.mjs';
import {collectibleFinish} from './diamonds-collector-v1165.mjs?v=1201';
import {canonicalCard,printedRank,cardLabel,ownedOptions,prepareOffer,availableActions,statusLabel,actionLabel,countIncoming} from './trading-table-v1176.mjs?v=1201';
const $=id=>document.getElementById(id),api=accounts(localStorage,()=>{});
const el=(tag,cls='',txt='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=='')n.textContent=txt;return n};
const button=(label,click,cls='')=>{const b=el('button',cls,label);b.type='button';b.onclick=click;return b};
const status=(message='',error=false)=>{$('trade-status').textContent=message;$('trade-status').dataset.error=String(error);$('refresh').hidden=!error};
const displayDate=value=>{const t=new Date(value);return Number.isFinite(t.getTime())?t.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'—'};
let tab='home',picker=null,reviewId=null,completion=null,filters={search:'',faction:'',finish:''},limit=24,remoteLoading=false,me=null,players=[],offers=[],owned=[],remote=[],remoteFor='',draft={recipient:'',offered:'',requested:''},loading=false,busy=false,remoteToken=0,detailToken=0,refreshToken=0,initialized=false,history=[],historyMore=false,historyLoaded=false,historyBusy=false,confirmResolve=null;
const requestedTab=new URLSearchParams(location.search).get('tab');if(['trade','gift','offers','history'].includes(requestedTab))tab=requestedTab;
const requestedPlayer=new URLSearchParams(location.search).get('player');if(requestedPlayer){draft.recipient=requestedPlayer;if(tab==='home')tab='trade'};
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
const titles={home:'TRADING TABLE',trade:'PROPOSE TRADE',gift:'SEND GIFT',offers:'MY OFFERS',history:'TRADE HISTORY',complete:'TRANSFER COMPLETE'};
function go(next,{fresh=false}={}){
 if(busy)return;picker=null;reviewId=null;completion=null;status();tab=next;
 if(fresh){draft={recipient:'',offered:'',requested:''};remote=[];remoteFor='';remoteToken++;remoteLoading=false}
 render();if(next==='history'&&!historyLoaded)void fetchHistory(true);
 if(next==='trade'&&draft.recipient&&remoteFor!==draft.recipient)void selectRecipient(draft.recipient);
}
function tabs(){
 const back=button(picker?'‹ Back to selection':reviewId?'‹ My offers':'‹ Trading Table',()=>{if(busy)return;if(picker){picker=null;render()}else if(reviewId){reviewId=null;render()}else go('home')},'trade-local-back');
 back.disabled=busy;$('trade-tabs').replaceChildren(...(tab==='home'?[]:[back]));$('trade-tabs').hidden=tab==='home';
 document.querySelector('h1').textContent=picker?'SELECT CARD':reviewId?'REVIEW OFFER':titles[tab];
 document.querySelector('main').dataset.tradeView=picker?'picker':reviewId?'review':tab;
}
function landing(){
 const p=el('section','trade-landing');
 for(const [title,description,next] of [['Propose trade','Exchange one collectible card for another','trade'],['Send gift','Give a card to another commander','gift'],['My offers','Review incoming and sent offers','offers']]){
  const b=button('',()=>go(next,{fresh:next==='trade'||next==='gift'}),'trade-entry');
  const words=el('div');words.append(el('strong','',title),el('small','',description));b.append(words);
  if(next==='offers'&&countIncoming(offers))b.append(el('span','tab-count',String(countIncoming(offers))));
  b.append(el('span','entry-arrow','›'));p.append(b)
 }
 p.append(button('Trade history',()=>go('history'),'trade-history-link'));return p
}
function art(c,{inspect=true}={}){
 const v=canonicalCard(c);const wrap=el('div');
 if(!v){wrap.append(el('div','trade-placeholder','Select a card'));return wrap}
 const box=el('div','trade-art');box.innerHTML=serializedCardMarkup(printedRank(v),v.faction,'','',v);const card=box.querySelector('button');card.type='button';card.disabled=!inspect;card.removeAttribute('data-action');card.setAttribute('aria-label','Inspect '+cardLabel(v));if(inspect)card.onclick=()=>void inspectCard(v);
 wrap.className='trade-card-wrap';wrap.append(box,el('p','trade-card-caption',cardLabel(v)),el('div','trade-serial','Edition '+String(v.edition).padStart(2,'0')+' · '+(collectibleFinish(printedRank(v),v)==='foil'?'Foil':'Standard')),el('div','trade-serial',v.card_id));return wrap;
}
function pair(left,right,leftLabel,rightLabel,gift=false,inspect=true){
 const grid=el('div',gift?'trade-single':'trade-pair');
 const side=(c,label)=>{const n=el('div','trade-side');n.append(el('div','trade-side-title',label),art(c,{inspect}));return n};
 grid.append(side(left,leftLabel));if(!gift)grid.append(el('span','exchange-mark','⇄'),side(right,rightLabel));return grid;
}
function offerCards(o,inspect=true){
 const incoming=o.direction==='incoming',closed=o.status!=='pending'&&o.status!=='completed',send=closed?'YOUR CARD':'YOU SEND',receive=closed?'OFFERED TO YOU':'YOU RECEIVE';
 return o.kind==='gift'?pair(o.offered,null,incoming?receive:send,'',true,inspect):pair(incoming?o.requested:o.offered,incoming?o.offered:o.requested,send,receive,false,inspect)
}
async function inspectCard(c){
 const v=canonicalCard(c);if(!v)return;const token=++detailToken;
 $('inspect-title').textContent=cardLabel(v);$('inspect-details').open=false;
 $('inspect-card').replaceChildren(art(v,{inspect:false}));$('inspect-legacy').replaceChildren(el('p','muted','Loading card legacy…'));$('inspect-history').replaceChildren();
 if(!$('trade-inspect').open)$('trade-inspect').showModal();
 try{
  const data=await api.tradeCardLegacy(v);if(token!==detailToken||!$('trade-inspect').open)return;
  renderCardLegacy($('inspect-legacy'),$('inspect-history'),data);
 }catch(e){if(token===detailToken)$('inspect-legacy').replaceChildren(el('p','muted',activeCard(v)?'Card legacy unavailable. Try again.':'Combat legacy is visible to both commanders once a direct offer is sent.'))}
}
$('inspect-close').onclick=()=>$('trade-inspect').close();
$('trade-inspect').addEventListener('close',()=>{detailToken++});
function confirmAction(title,message,verb,visual=null){
 return new Promise(resolve=>{
  if(confirmResolve){confirmResolve(false);confirmResolve=null}
  confirmResolve=resolve;$('confirm-title').textContent=title;$('confirm-message').textContent=message;$('confirm-yes').textContent=verb;$('confirm-cards').replaceChildren(...(visual?[visual]:[]));$('trade-confirm').showModal();
 });
}
function settleConfirm(answer){const r=confirmResolve;confirmResolve=null;if($('trade-confirm').open)$('trade-confirm').close();r?.(answer)}
$('confirm-no').onclick=()=>settleConfirm(false);$('confirm-yes').onclick=()=>settleConfirm(true);
$('trade-confirm').addEventListener('cancel',e=>{e.preventDefault();settleConfirm(false)});
async function selectRecipient(name){
 const token=++remoteToken;draft.recipient=name;draft.requested='';remote=[];remoteFor='';remoteLoading=!!name&&tab==='trade';status();render();
 if(!remoteLoading)return;
 status('Loading '+name+'’s collectible cards…');
 try{const d=await api.tradingTable('inventory',{player:name});if(token!==remoteToken||draft.recipient!==name)return;remote=(d?.cards||[]).map(canonicalCard).filter(Boolean);remoteFor=name;status(remote.length?'':'This commander has no collectible cards.')}catch(e){if(token===remoteToken)status(e.message,true)}finally{if(token===remoteToken){remoteLoading=false;render()}}
}
function startPicker(which){picker=which;filters={search:'',faction:'',finish:''};limit=24;render()}
function cardSlot(c,label,which,disabled=false){
 const n=el('div','trade-side');n.append(el('div','trade-side-title',label));
 if(c){n.append(art(c),button('Change card',()=>startPicker(which),'slot-change'))}
 else{const b=button('',()=>startPicker(which),'trade-placeholder slot-button');b.append(el('span','slot-plus','+'),el('span','',disabled?'Choose commander first':'Select card'));b.disabled=disabled;n.append(b)}
 return n
}
function compose(kind){
 const gift=kind==='gift',panel=el('section','trade-panel trade-compose');
 panel.append(makeSelect('Commander','Select a commander',players.map(p=>({value:p,label:p})),draft.recipient,name=>void selectRecipient(name)));
 if(!draft.recipient){panel.append(el('p','empty-state','Choose a commander to start.'));return panel}
 const available=own(),selected=available.find(c=>c.card_id===draft.offered&&!c.reserved);
 if(!selected)draft.offered='';
 const requested=(remoteFor===draft.recipient?remote:[]).find(c=>c.card_id===draft.requested);
 if(!requested)draft.requested='';
 const slots=el('div',gift?'trade-single':'trade-pair');slots.append(cardSlot(selected,'YOU SEND','offered'));
 if(!gift)slots.append(el('span','exchange-mark','⇄'),cardSlot(requested,'YOU RECEIVE','requested',remoteFor!==draft.recipient));panel.append(slots);
 if(!gift&&!remoteLoading&&remoteFor!==draft.recipient)panel.append(button('Retry loading cards',()=>void selectRecipient(draft.recipient),'slot-change'));
 const send=button(gift?'Review gift':'Review trade',()=>void sendOffer(kind),'primary trade-submit');
 send.disabled=busy||!selected||!gift&&!requested;panel.append(send);return panel;
}
function pickerPage(){
 const p=el('section','trade-panel'),search=el('input','trade-search');search.type='search';search.placeholder='Search card name or serial';search.setAttribute('aria-label','Search cards');search.value=filters.search;
 const source=picker==='offered'?own():remote,grid=el('div','trade-picker-grid'),count=el('p','trade-picker-count');
 const update=()=>{const q=filters.search.trim().toLowerCase(),list=source.filter(c=>(!filters.faction||c.faction===filters.faction)&&(!filters.finish||collectibleFinish(printedRank(c),c)===filters.finish)&&(!q||(cardLabel(c)+' '+c.card_id).toLowerCase().includes(q)));
 count.textContent=list.length+' cards';grid.replaceChildren();
 for(const c of list.slice(0,limit)){const item=el('article','picker-card');item.append(art(c));const b=button(c.reserved?'Offer pending':'Select',()=>{draft[picker]=c.card_id;picker=null;render()},'picker-select');b.setAttribute('aria-label',c.reserved?'Reserved '+c.card_id:'Select '+c.card_id);b.disabled=!!c.reserved||busy;item.append(b);grid.append(item)}
 if(!list.length)grid.append(el('p','empty-state','No matching cards.'));
 if(list.length>limit)grid.append(button('Show more cards',()=>{limit+=24;update()},'history-more'))};
 search.oninput=()=>{filters.search=search.value;limit=24;update()};
 const controls=el('div','trade-filters');controls.append(makeSelect('Faction','All factions',[...new Set(source.map(c=>c.faction))].sort().map(f=>({value:f,label:f})),filters.faction,v=>{filters.faction=v;limit=24;update()}),makeSelect('Finish','All finishes',[{value:'standard',label:'Standard'},{value:'foil',label:'Foil'}],filters.finish,v=>{filters.finish=v;limit=24;update()}));
 p.append(el('h2','',picker==='offered'?'YOUR COLLECTION':draft.recipient.toUpperCase()+'’S COLLECTION'),search,controls,count,grid);update();return p
}
async function sendOffer(kind){
 if(busy)return;let payload;
 try{payload=prepareOffer({id:crypto.randomUUID(),kind,recipient:draft.recipient,offered:draft.offered,requested:kind==='gift'?null:draft.requested},own(),remote,players)}catch(e){status(e.message,true);return}
 const gift=kind==='gift';
 if(!await confirmAction(gift?'Send this gift?':'Send this trade offer?',(gift?'Gift to ':'Trade with ')+payload.recipient+'\nCards move only upon acceptance. Offers expire after 7 days. An equipped card that leaves your collection reverts to its standard slot.','Send offer',pair(own().find(c=>c.card_id===payload.offered),remote.find(c=>c.card_id===payload.requested),'YOU SEND','YOU RECEIVE',gift,false)))return;
 busy=true;render();status('Sending offer…');
 try{const response=await api.tradingTable('create',payload);if(!response.ok)throw Error(response.message||'Offer could not be sent');draft={recipient:'',offered:'',requested:''};remote=[];remoteFor='';tab='offers';const refreshed=await refresh(false);if(refreshed)status('Offer sent. Waiting for acceptance.')}catch(e){status(e.message,true)}finally{busy=false;render()}
}
function offerRow(o,{historyOnly=false}={}){
 const row=el(historyOnly?'details':'article','offer-row compact-offer'),head=el(historyOnly?'summary':'div','offer-head'),names=el('div'),badge=el('span','offer-status',statusLabel(o.status));
 const incoming=o.direction==='incoming';names.append(el('strong','',(o.kind==='gift'?'Gift':'Trade')+' '+(incoming?'from '+o.sender:'to '+o.recipient)),el('small','',displayDate(o.created_at)));badge.dataset.status=o.status;head.append(names,badge);row.append(head);
 const summary=el('p','offer-summary',cardLabel(o.offered)+(o.kind==='trade'?' ⇄ '+cardLabel(o.requested):''));names.append(summary);
 if(historyOnly){row.append(offerCards(o,o.kind==='gift'&&activeCard(o.offered)));if(o.resolved_at)row.append(el('small','offer-date',statusLabel(o.status)+' · '+displayDate(o.resolved_at)))}
 else{const b=button('Review offer',()=>{reviewId=o.id;render()},'review-offer');b.setAttribute('aria-label','Review offer '+o.id);row.append(b)}
 return row;
}
function reviewPage(){
 const o=pending().find(x=>x.id===reviewId),p=el('section','trade-panel');
 if(!o){p.append(el('p','empty-state','This offer is no longer pending.'),button('Back to offers',()=>{reviewId=null;render()}));return p}
 p.append(el('h2','',(o.kind==='gift'?'GIFT':'TRADE')+' '+(o.direction==='incoming'?'FROM '+o.sender:'TO '+o.recipient)),offerCards(o),el('small','offer-date','Expires '+displayDate(o.expires_at)));
 const acts=el('div','offer-actions');for(const action of availableActions(o)){const b=button(actionLabel(action),()=>void resolveOffer(o,action),action==='accept'?'primary':'');b.disabled=busy;acts.append(b)}p.append(acts);return p
}
async function resolveOffer(o,action){
 if(busy||!availableActions(o).includes(action))return;
 const accepting=action==='accept',gift=o.kind==='gift',verb=actionLabel(action);
 const message=accepting?'The card transfer cannot be undone.':verb+' this '+(gift?'gift':'trade')+'? Ownership will not change.';
 if(!await confirmAction(accepting?'Accept '+(gift?'gift':'trade')+'?':verb+'?',message,verb,accepting?offerCards(o,false):null))return;
 busy=true;render();status('Updating offer…');
 try{const r=await api.tradingTable(action,{id:o.id});historyLoaded=false;const refreshed=await refresh(false);if(!r.ok){status(r.message||'Offer is no longer available.',true);return}reviewId=null;if(accepting){completion={card:o.offered,kind:o.kind};tab='complete';if(refreshed)status()}else if(refreshed)status(action==='decline'?'Offer declined.':'Offer cancelled.')}catch(e){status(e.message,true)}finally{busy=false;render()}
}
function completePage(){
 const p=el('section','trade-panel trade-acquisition'),{card,kind}=completion;
 p.dataset.faction=card.faction;p.append(el('p','',kind==='gift'?'New gift received':'New card acquired'),art(card));
 const a=el('a','primary collection-action','View collection');a.href='./collection-v1165.html?v=1248';p.append(a,button('Return to Trading Table',()=>go('home')));return p
}
function offersPage(){
 const outer=el('div','offers-sections'),incoming=pending().filter(o=>o.direction==='incoming'),outgoing=pending().filter(o=>o.direction==='outgoing');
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
 const section=el('section','trade-panel');section.setAttribute('aria-label','Trade history records');
 if(historyBusy&&!history.length)section.append(el('p','empty-state','Loading history…'));else if(!history.length)section.append(el('p','empty-state','No completed or resolved offers yet.'));
 for(const o of history)section.append(offerRow(o,{historyOnly:true}));
 if(historyMore){const b=button(historyBusy?'Loading…':'Load more',()=>void fetchHistory(),'history-more');b.disabled=historyBusy;section.append(b)}return section;
}
function render(){
 tabs();const content=$('trade-content');content.replaceChildren();
 if(!initialized){if(!loading){const link=el('a','back-link','Sign in to SUITS ›');link.href='./accounts-v070.html';content.append(link)}return}
 content.append(picker?pickerPage():reviewId?reviewPage():tab==='home'?landing():tab==='trade'||tab==='gift'?compose(tab):tab==='offers'?offersPage():tab==='history'?historyPage():completion?completePage():landing());
}
async function refresh(showStatus=true){
 loading=true;const token=++refreshToken;$('refresh').disabled=true;if(showStatus)status('Refreshing Trading Table…');
 try{
  const [d,c]=await Promise.all([api.tradingTable('overview'),api.collectibleCards()]);if(token!==refreshToken)return;
  if(!d?.me||!c?.uid)throw Error('Sign in to SUITS to trade cards.');
  if(me&&me!==d.me){draft={recipient:'',offered:'',requested:''};remote=[];remoteFor='';remoteToken++;history=[];historyLoaded=false;initialized=false}
  me=d.me;players=Array.isArray(d.players)?d.players:[];offers=Array.isArray(d.offers)?d.offers:[];owned=Array.isArray(c.cards)?c.cards:[];
  if(!players.includes(draft.recipient)){draft.recipient='';draft.requested='';remote=[];remoteFor=''}
  $('account-name').textContent=me+' · '+owned.length+' collectible cards';initialized=true;if(showStatus)status();return true;
 }catch(e){if(token===refreshToken){if(!initialized)$('account-name').textContent='Trading Table unavailable';status(e.message,true)}return false}finally{if(token===refreshToken){loading=false;$('refresh').disabled=false;render()}}
}
$('refresh').onclick=()=>{if(!busy){historyLoaded=false;void refresh().then(()=>{if(tab==='history')void fetchHistory(true);if(tab==='trade'&&draft.recipient&&remoteFor!==draft.recipient)void selectRecipient(draft.recipient)})}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy&&initialized&&tab!=='history'&&!picker&&!$('trade-inspect').open&&!$('trade-confirm').open)void refresh(false)});
window.addEventListener('storage',e=>{if(e.key==='suits.cloud.session.v1'){detailToken++;remoteToken++;refreshToken++;initialized=false;owned=[];offers=[];history=[];remote=[];players=[];location.reload()}});
setInterval(()=>{if(!document.hidden&&!busy&&initialized&&tab==='offers'&&!$('trade-inspect').open&&!$('trade-confirm').open)void refresh(false)},15000);
render();await refresh();if(tab==='history'&&initialized)void fetchHistory(true);if(tab==='trade'&&draft.recipient)void selectRecipient(draft.recipient);
