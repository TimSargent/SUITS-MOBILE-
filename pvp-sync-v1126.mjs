// Realtime is a wakeup signal only; authoritative state always comes from the existing authenticated endpoint.
export function makePvpSignal({auth,url,onSignal,onStatus=()=>{},Socket=globalThis.WebSocket,now=()=>Date.now(),schedule=setTimeout,cancel=clearTimeout,repeat=setInterval,unrepeat=clearInterval}){
 let socket=null,connecting=false,closed=false,joined=false,epoch=0,seq=1,heartbeat=null,joinTimer=null,lastTry=0,lastBeat=0,lastAuth=0,uid=null,token=null;
 const topic='realtime:suits-pvp-signals';
 const send=(event,payload={},t=topic,join='1')=>{if(socket?.readyState===1)socket.send(JSON.stringify([join,String(++seq),t,event,payload]));};
 function stop(permanent=false){epoch++;closed=permanent;connecting=false;joined=false;if(heartbeat!==null)unrepeat(heartbeat);if(joinTimer!==null)cancel(joinTimer);heartbeat=joinTimer=null;const old=socket;socket=null;try{old?.close()}catch{}uid=token=null;onStatus(false);}
 async function connect(){
  if(closed||connecting||socket||!Socket||now()-lastTry<3000)return;
  connecting=true;lastTry=now();const generation=++epoch;
  try{const a=await auth();if(generation!==epoch)return;if(!a?.access_token||!a?.user?.id){connecting=false;return;}uid=a.user.id;token=a.access_token;
   const ws=new Socket(url);socket=ws;connecting=false;lastBeat=now();lastAuth=now();seq=1;
   const fail=()=>{if(socket===ws)stop(false);};
   joinTimer=schedule(fail,7000);
   ws.onopen=()=>{if(socket!==ws)return;ws.send(JSON.stringify(['1','1',topic,'phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[{event:'*',schema:'public',table:'suits_pvp_signals',filter:'user_id=eq.'+uid}],private:false},access_token:token}]));};
   ws.onmessage=e=>{if(socket!==ws)return;let m;try{m=JSON.parse(e.data)}catch{return;}if(!Array.isArray(m)||m.length!==5)return;const [j,ref,t,event,p]=m;
    if(t==='phoenix'&&event==='phx_reply'){lastBeat=now();return;}
    if(t!==topic)return;
    if(event==='phx_reply'&&ref==='1'){if(p?.status!=='ok'){fail();return;}joined=true;cancel(joinTimer);joinTimer=null;onStatus(true);onSignal();return;}
    if(event==='phx_error'||event==='phx_close'||event==='system'&&p?.status==='error'){fail();return;}
    if(joined&&event==='postgres_changes'&&p?.data?.table==='suits_pvp_signals'&&p.data.record?.user_id===uid)onSignal();
   };
   ws.onerror=fail;ws.onclose=fail;
   heartbeat=repeat(async()=>{if(socket!==ws||ws.readyState!==1)return;if(now()-lastBeat>45000){fail();return;}send('heartbeat',{},'phoenix',null);
     if(now()-lastAuth>=20000){lastAuth=now();try{const a=await auth();if(socket!==ws)return;if(a?.user?.id!==uid||!a?.access_token){fail();return;}if(a.access_token!==token){token=a.access_token;send('access_token',{access_token:token});}}catch{fail();}}
   },20000);
  }catch{if(generation===epoch){connecting=false;stop(false);}}
 }
 return {connect,stop,ready:()=>joined};
}
export function pollDelay({active=false,realtime=false,failures=0,hidden=false}={}){if(hidden)return 2000;if(failures)return Math.min(4000,500*2**Math.min(failures,3));return realtime?(active?1800:3500):(active?350:900);}
export function shouldAcceptView(incoming,id,version){return !!incoming?.state?.players&&incoming.id===id&&Number.isInteger(incoming.version)&&incoming.version>=version;}
export function resumeMatch(matches,awaiting){return (matches||[]).find(m=>m.status==='active'&&m.id===awaiting)||(matches||[]).find(m=>m.status==='active')||null;}
