export const QUICK=['Good luck!','Well played.','Nice move!','You got me.','Rematch?','Good game!'];
export function warfareRecap(m,names){
 const s=m?.state,r=s?.result;
 if(!r||s.endReason||!['shop','resolve','end'].includes(s.phase)&&s.clock?.stage!=='resolve'||!Array.isArray(r.scores)||!Array.isArray(r.damage))return [];
 const [a,b]=r.scores;if(!Number.isFinite(a)||!Number.isFinite(b))return [];
 const winner=a===b?'Draw':names[a>b?0:1]+' wins '+Math.max(a,b)+'–'+Math.min(a,b);
 const loss=r.damage.map((d,i)=>d>0?names[i]+' −'+d+' HP':null).filter(Boolean).join(', ')||'No damage';
 const hp=(Array.isArray(r.life)?r.life:s.players.map(p=>p.life)).map((v,i)=>names[i]+' '+v).join(' · ');
 return [{key:m.id+':'+r.round,body:'R'+r.round+' · '+winner+' · '+loss+' | HP: '+hp}];
}
export function tablesRecaps(m,seats){
 const name=id=>seats.find(s=>s.player===id)?.name||'Commander';
 return (m?.history||[]).filter(r=>Array.isArray(r.players)&&r.damage).map(r=>{
  const losses=r.players.filter(p=>r.damage[p.id]>0).map(p=>name(p.id)+' −'+r.damage[p.id]+' HP').join(', ')||'No damage';
  const hp=r.players.map(p=>name(p.id)+' '+p.life+(p.eliminated?' OUT':'')).join(' · ');
  return {key:m.id+':'+r.round,body:'R'+r.round+' · '+losses+' | HP: '+hp};
 });
}
export function splitRecap(body){const i=body.indexOf(' | HP: ');return i<0?[body,null]:[body.slice(0,i),body.slice(i+3)]}
const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n};
export const PLAYER_CHAT_ENABLED=false;
export function mountWarComms({api,mode,enabled=PLAYER_CHAT_ENABLED}){
 if(!PLAYER_CHAT_ENABLED||!enabled)return {set(){}};
 if(!document.querySelector('link[data-war-comms]')){const style=el('link');style.rel='stylesheet';style.href='./war-comms-v2.css';style.dataset.warComms='';document.head.append(style)}

 const trigger=el('button');trigger.type='button';trigger.className='war-comms-trigger';trigger.hidden=true;trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');const unreadBadge=el('span');unreadBadge.className='war-comms-unread';unreadBadge.hidden=true;trigger.append(el('span','COMMS'),unreadBadge);
 const dialog=el('dialog');dialog.className='war-comms-dialog';dialog.setAttribute('aria-label','War Comms');
 const head=el('div');head.className='war-comms-head';const title=el('strong','WAR COMMS'),channel=el('span',mode==='tables'?'TABLE CHANNEL':'WARFARE CHANNEL'),close=el('button','⌄');title.className='war-comms-title';channel.className='war-comms-channel';close.className='war-comms-close';close.type='button';close.setAttribute('aria-label','Collapse War Comms');close.autofocus=true;head.append(title,channel,close);
 const hint=el('small','Combat timer stays active.');hint.className='war-comms-hint';const feed=el('div');feed.className='war-comms-feed';feed.setAttribute('role','log');feed.setAttribute('aria-live','polite');
 const status=el('div');status.className='war-comms-status';status.setAttribute('role','status');
 const composer=el('div'),blocked=el('details'),blockedSummary=el('summary','Blocked players'),blockedList=el('div');blocked.className='war-comms-blocked';blocked.append(blockedSummary,blockedList);const footer=el('footer');footer.className='war-comms-footer';footer.append(composer,blocked);
 dialog.append(head,hint,feed,status,footer);document.body.append(dialog);
 let scope=null,gen=0,writeSeq=0,me=null,unread=0,initialized=false,readBusy=false,writeBusy=false,rows=[],blocks=[],recaps=new Map(),names={},timer=null,writable=true;
 const seen=new Set();let signature='';
 function button(label,fn){const b=el('button',label);b.type='button';b.onclick=fn;return b}
 function badge(){unreadBadge.hidden=!unread;unreadBadge.textContent='• '+Math.min(unread,99);trigger.setAttribute('aria-label',unread?'War Comms, '+unread+' unread':'War Comms')}
 function paint(){
  badge(); if(!dialog.open)return;
  const combined=[...rows.map(x=>({...x,time:Date.parse(x.sent_at)})),...recaps.values()].sort((a,b)=>a.time-b.time);
  const key=JSON.stringify([combined,blocks,names]);if(key===signature)return;signature=key;
  const atBottom=feed.scrollHeight-feed.scrollTop-feed.clientHeight<50;
  feed.replaceChildren();if(!combined.length)feed.append(el('small','No transmissions yet.'));
  for(const x of combined){const row=el('div');row.className='war-comms-msg'+(x.system?' system':'');const player=names[x.sender]||names[x.sender_name];const who=el('b',x.system?'STRATOS':(player?.displayName||x.sender_name)+(player?.faction?' · '+player.faction:''));if(player?.color)who.style.color=player.color;const meta=el('div');meta.className='war-comms-msg-head';meta.append(who);
   if(!x.system&&x.sender!==me){const tools=el('details');tools.className='war-comms-msg-tools';const menu=el('summary','⋯');menu.setAttribute('aria-label','Message options');const options=el('div');options.append(button('Report',()=>{if(confirm('Report this message to SUITS moderation?'))void write('report',{message_id:x.id})}),button('Block',()=>{if(confirm('Block messages from '+x.sender_name+'?'))void write('block',{message_id:x.id})}));tools.append(menu,options);meta.append(tools)}row.append(meta);const [message,hp]=x.system?splitRecap(x.body):[x.body,null];const body=el('div',message);body.className='war-comms-msg-body';row.append(body);if(hp){const line=el('div',hp);line.className='war-comms-recap-hp';row.append(line)}feed.append(row)}
  if(atBottom)feed.scrollTop=feed.scrollHeight;
  blockedList.replaceChildren(...blocks.map(x=>{const line=el('div',x.name+' ');line.append(button('Unblock',()=>void write('unblock',{player:x.id})));return line}));
 }
 function update(data){me=data.me;rows=data.messages||[];blocks=data.blocked||[];blocked.hidden=!blocks.length;for(const r of rows){if(initialized&&!seen.has(r.id)&&r.sender!==me&&!dialog.open)unread++;seen.add(r.id)}initialized=true;paint()}
 function queue(ms){clearTimeout(timer);if(scope&&!document.hidden)timer=setTimeout(read,ms??(dialog.open?3000:8000))}
 async function read(){if(!scope||document.hidden)return;if(readBusy||writeBusy){queue(1000);return}readBusy=true;const g=gen,seq=writeSeq;try{const data=await api.comms({action:'view',mode,scope});if(g===gen&&seq===writeSeq){update(data);status.textContent=''}}catch(e){if(g===gen)status.textContent='Comms unavailable · '+e.message}finally{readBusy=false;queue()}}
 async function write(action,extra){if(!scope||writeBusy||action==='send'&&!writable)return false;writeBusy=true;writeSeq++;const g=gen;try{const data=await api.comms({action,mode,scope,...extra});if(g===gen){update(data);status.textContent=action==='report'?'Report recorded.':''}return g===gen}catch(e){if(g===gen)status.textContent=e.message;return false}finally{writeBusy=false;queue()}}
 if(mode==='warfare'){composer.className='war-comms-quick';for(const q of QUICK)composer.append(button(q,()=>void write('send',{body:q})))}
 else {const form=el('form');form.className='war-comms-form';const input=el('input');input.maxLength=180;input.placeholder='Transmit message…';input.setAttribute('aria-label','Message');const send=el('button','Send');send.type='submit';form.append(input,send);form.onsubmit=async e=>{e.preventDefault();const body=input.value.trim();if(body&&await write('send',{body})&&input.value.trim()===body)input.value=''};composer.append(form)}
 let closeTimer=null;
 function collapse(immediate=false){if(!dialog.open)return;clearTimeout(closeTimer);if(immediate||matchMedia('(prefers-reduced-motion: reduce)').matches){dialog.close();return}dialog.dataset.closing='';closeTimer=setTimeout(()=>{if(dialog.open)dialog.close()},185)}
 function resizeDrawer(){const v=window.visualViewport;if(!v)return;dialog.style.setProperty('--comms-keyboard',Math.max(0,window.innerHeight-v.height-v.offsetTop)+'px');dialog.style.setProperty('--comms-available',v.height+'px')}
 window.visualViewport?.addEventListener('resize',resizeDrawer);window.visualViewport?.addEventListener('scroll',resizeDrawer);
 trigger.onclick=()=>{if(!scope||dialog.open)return;unread=0;signature='';resizeDrawer();dialog.showModal();trigger.setAttribute('aria-expanded','true');paint();feed.scrollTop=feed.scrollHeight;void read()};close.onclick=()=>collapse();dialog.addEventListener('cancel',e=>{e.preventDefault();collapse()});dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)collapse()});dialog.addEventListener('close',()=>{clearTimeout(closeTimer);delete dialog.dataset.closing;trigger.setAttribute('aria-expanded','false');unread=0;badge();queue()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else queue(0)});window.addEventListener('pagehide',()=>clearTimeout(timer));window.addEventListener('pageshow',()=>queue(0));
 return {set(id,target,{recaps:reports=[],players={},canSend=true}={}){
  if(id!==scope){gen++;scope=id;const input=composer.querySelector('input');if(input)input.value='';rows=[];blocks=[];seen.clear();recaps.clear();unread=0;initialized=false;signature='';status.textContent='';if(dialog.open)collapse(true);clearTimeout(timer);if(scope)queue(0)}
  writable=canSend;composer.hidden=!writable;names=players;blocked.hidden=!blocks.length;
  if(!id||!target){trigger.hidden=true;return}if(trigger.parentNode!==target){const menu=target.querySelector('.table-menu');if(menu)target.insertBefore(trigger,menu);else target.append(trigger)}trigger.hidden=false;
  for(const r of reports)if(!recaps.has(r.key)){recaps.set(r.key,{...r,time:Date.now(),system:true});if(!dialog.open)unread++}paint();
 }};
}
