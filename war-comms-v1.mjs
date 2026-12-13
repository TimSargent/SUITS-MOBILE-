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
const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n};
export function mountWarComms({api,mode,enabled=true}){
 if(!enabled)return {set(){}};
 const style=el('style');style.textContent='.war-comms-trigger{font-size:11px!important;min-height:36px!important;padding:6px 9px!important;color:#a5e6d0!important;border:1px solid #50796d!important;white-space:nowrap}.war-comms-dialog{box-sizing:border-box;width:min(94vw,440px);max-height:85dvh;overflow:auto;background:#131b20;color:#e7eef0;border:1px solid #50796d;border-radius:14px;padding:14px;margin:auto;font:14px system-ui}.war-comms-dialog::backdrop{background:#05090dbb}.war-comms-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px}.war-comms-feed{max-height:42dvh;min-height:80px;overflow:auto;overscroll-behavior:contain;display:grid;gap:6px;padding:4px}.war-comms-msg{background:#253137;padding:8px;border-radius:8px;overflow-wrap:anywhere}.war-comms-msg b{display:block;font-size:11px;color:#91dac6;margin-bottom:4px}.war-comms-msg.system{border-left:3px solid #c9b178;background:#302e26}.war-comms-msg.system b{color:#e9ce8e}.war-comms-dialog button{font-size:12px;min-height:32px;padding:6px 9px;margin:2px}.war-comms-quick{display:grid;grid-template-columns:1fr 1fr;gap:3px}.war-comms-form{display:flex;gap:6px;margin-top:8px}.war-comms-form input{min-width:0;flex:1;font-size:16px;background:#202b31;color:inherit;border:1px solid #647b7b;border-radius:8px;padding:8px}.war-comms-status{color:#e5c68d;font-size:12px;min-height:18px}.war-comms-dialog [hidden],.war-comms-trigger[hidden]{display:none!important}';document.head.append(style);
 const trigger=el('button','COMMS');trigger.type='button';trigger.className='war-comms-trigger';trigger.hidden=true;
 const dialog=el('dialog');dialog.className='war-comms-dialog';dialog.setAttribute('aria-label','War Comms');
 const head=el('div');head.className='war-comms-head';const title=el('strong','WAR COMMS'),close=el('button','Close');close.type='button';head.append(title,close);
 const hint=el('small','Combat timer continues while Comms is open.');const feed=el('div');feed.className='war-comms-feed';feed.setAttribute('role','log');feed.setAttribute('aria-live','polite');
 const status=el('div');status.className='war-comms-status';status.setAttribute('role','status');
 const composer=el('div'),blocked=el('details'),blockedSummary=el('summary','Blocked players'),blockedList=el('div');blocked.append(blockedSummary,blockedList);
 dialog.append(head,hint,feed,status,composer,blocked);document.body.append(dialog);
 let scope=null,gen=0,writeSeq=0,me=null,unread=0,initialized=false,readBusy=false,writeBusy=false,rows=[],blocks=[],recaps=new Map(),names={},timer=null,writable=true;
 const seen=new Set();let signature='';
 function button(label,fn){const b=el('button',label);b.type='button';b.onclick=fn;return b}
 function badge(){trigger.textContent='COMMS'+(unread?' · '+Math.min(unread,99):'');trigger.setAttribute('aria-label',unread?'War Comms, '+unread+' unread':'War Comms')}
 function paint(){
  badge(); if(!dialog.open)return;
  const combined=[...rows.map(x=>({...x,time:Date.parse(x.sent_at)})),...recaps.values()].sort((a,b)=>a.time-b.time);
  const key=JSON.stringify([combined,blocks,names]);if(key===signature)return;signature=key;
  const atBottom=feed.scrollHeight-feed.scrollTop-feed.clientHeight<50;
  feed.replaceChildren();if(!combined.length)feed.append(el('small','No transmissions yet.'));
  for(const x of combined){const row=el('div');row.className='war-comms-msg'+(x.system?' system':'');const who=el('b',x.system?'STRATOS':x.sender_name);if(names[x.sender]?.color)who.style.color=names[x.sender].color;
   row.append(who,el('div',x.body));
   if(!x.system&&x.sender!==me){const tools=el('div');tools.append(button('Report',()=>{if(confirm('Report this message to SUITS moderation?'))void write('report',{message_id:x.id})}),button('Block',()=>{if(confirm('Block messages from '+x.sender_name+'?'))void write('block',{message_id:x.id})}));row.append(tools)}feed.append(row)}
  if(atBottom)feed.scrollTop=feed.scrollHeight;
  blockedList.replaceChildren(...blocks.map(x=>{const line=el('div',x.name+' ');line.append(button('Unblock',()=>void write('unblock',{player:x.id})));return line}));
 }
 function update(data){me=data.me;rows=data.messages||[];blocks=data.blocked||[];for(const r of rows){if(initialized&&!seen.has(r.id)&&r.sender!==me&&!dialog.open)unread++;seen.add(r.id)}initialized=true;paint()}
 function queue(ms){clearTimeout(timer);if(scope&&!document.hidden)timer=setTimeout(read,ms??(dialog.open?3000:8000))}
 async function read(){if(!scope||document.hidden)return;if(readBusy||writeBusy){queue(1000);return}readBusy=true;const g=gen,seq=writeSeq;try{const data=await api.comms({action:'view',mode,scope});if(g===gen&&seq===writeSeq){update(data);status.textContent=''}}catch(e){if(g===gen)status.textContent='Comms unavailable · '+e.message}finally{readBusy=false;queue()}}
 async function write(action,extra){if(!scope||writeBusy||action==='send'&&!writable)return false;writeBusy=true;writeSeq++;const g=gen;try{const data=await api.comms({action,mode,scope,...extra});if(g===gen){update(data);status.textContent=action==='report'?'Report recorded.':''}return g===gen}catch(e){if(g===gen)status.textContent=e.message;return false}finally{writeBusy=false;queue()}}
 if(mode==='warfare'){composer.className='war-comms-quick';for(const q of QUICK)composer.append(button(q,()=>void write('send',{body:q})))}
 else {const form=el('form');form.className='war-comms-form';const input=el('input');input.maxLength=180;input.placeholder='Transmit message…';input.setAttribute('aria-label','Message');const send=el('button','Send');send.type='submit';form.append(input,send);form.onsubmit=async e=>{e.preventDefault();const body=input.value.trim();if(body&&await write('send',{body})&&input.value.trim()===body)input.value=''};composer.append(form)}
 trigger.onclick=()=>{if(!scope||dialog.open)return;unread=0;signature='';dialog.showModal();paint();feed.scrollTop=feed.scrollHeight;void read()};close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{unread=0;badge();queue()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else queue(0)});window.addEventListener('pagehide',()=>clearTimeout(timer));window.addEventListener('pageshow',()=>queue(0));
 return {set(id,target,{recaps:reports=[],players={},canSend=true}={}){
  if(id!==scope){gen++;scope=id;const input=composer.querySelector('input');if(input)input.value='';rows=[];blocks=[];seen.clear();recaps.clear();unread=0;initialized=false;signature='';status.textContent='';if(dialog.open)dialog.close();clearTimeout(timer);if(scope)queue(0)}
  writable=canSend;composer.hidden=!writable;names=players;
  if(!id||!target){trigger.hidden=true;return}if(trigger.parentNode!==target)target.append(trigger);trigger.hidden=false;
  for(const r of reports)if(!recaps.has(r.key)){recaps.set(r.key,{...r,time:Date.now(),system:true});if(!dialog.open)unread++}paint();
 }};
}
