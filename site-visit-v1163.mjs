import {recordSiteVisitV2} from './accounts-v070.mjs?v=analytics-v2';
import {VISIT_ID as ID,VISIT_OPT as OPT,LANDING,validBrowser,shouldTrack,acquisition} from './visit-attribution-v2.mjs';
export {shouldTrack};
const LAST='suits.visit.last.v2';
export function installVisits({win=window,doc=document,send=recordSiteVisitV2,clock=Date.now}={}){
 let busy=false,initial=false,engaged=false,sentEngaged=false,pending=false;
 function optedOut(){try{return win.localStorage.getItem(OPT)==='1'}catch{return true}}
 function allowed(){const n=win.navigator;return shouldTrack({host:win.location.hostname,query:win.location.search,hidden:doc.hidden,dnt:n.doNotTrack,gpc:n.globalPrivacyControl,optout:optedOut()})}
 function paint(){for(const x of doc.querySelectorAll('[data-visit-optout]')){x.textContent=optedOut()?'Enable optional visit analytics':'Disable optional visit analytics';x.setAttribute('aria-pressed',String(optedOut()))}}
 let attributes;
 function attribution(){if(attributes)return attributes;let landing=null;try{landing=JSON.parse(win.sessionStorage.getItem(LANDING))}catch{}return attributes=acquisition({query:win.location.search,referrer:doc.referrer,landing,now:clock()})}
 async function report(force=false){
  try{if(!allowed())return;if(busy){pending||=force;return}
   const storage=win.localStorage,now=clock();
   if(!force&&!(engaged&&!sentEngaged)&&now-Number(storage.getItem(LAST)||0)<60000)return;
   let id=storage.getItem(ID);if(!validBrowser(id)){id=win.crypto.randomUUID();storage.setItem(ID,id)}
   const wasEngaged=engaged;busy=true;
   try{await send(id,{...attribution(),p_engaged:wasEngaged,p_automated:win.navigator.webdriver===true});if(allowed()&&storage.getItem(ID)===id){storage.setItem(LAST,String(now));sentEngaged ||= wasEngaged}}
   finally{busy=false;if(pending){pending=false;void report(true)}}
  }catch{busy=false}
 }
 function interact(e){if(!e.isTrusted||e.target?.closest?.('[data-visit-optout]')||!allowed())return;const first=!engaged;engaged=true;void report(first)}
 function bind(){
  if(initial)return;initial=true;paint();doc.addEventListener('click',e=>{if(!e.target.closest?.('[data-visit-optout]'))return;
   try{const store=win.localStorage;if(optedOut()){store.removeItem(OPT);engaged=false;sentEngaged=false;attributes=null;void report(true)}else{store.setItem(OPT,'1');store.removeItem(ID);store.removeItem(LAST);store.removeItem('suits.visit.last.v1');try{win.sessionStorage.removeItem(LANDING)}catch{}engaged=false;sentEngaged=false;pending=false;attributes=null}paint()}catch{}
  });
  doc.addEventListener('pointerdown',interact,{passive:true});doc.addEventListener('keydown',interact,{passive:true});void report();
 }
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void report()});win.addEventListener('pageshow',()=>void report());
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
 return {report};
}
if(typeof window!=='undefined'&&typeof document!=='undefined')installVisits();
