import {forgetFunnelSignup} from './funnel-client-v1222.mjs';
import {recordSiteVisit} from './accounts-v070.mjs?v=1163';
const ID='suits.visit.browser.v1',OPT='suits.visit.optout.v1',LAST='suits.visit.last.v1';
export function shouldTrack({host,query='',hidden=false,dnt,gpc,optout=false}){return host==='playsuits.app'&&!hidden&&!gpc&&dnt!=='1'&&!optout&&!new URLSearchParams(query).has('playtest')}
export function installVisits({win=window,doc=document,send=recordSiteVisit}={}){
 let busy=false,initial=false;
 function optedOut(){try{return win.localStorage.getItem(OPT)==='1'}catch{return true}}
 function paint(){for(const x of doc.querySelectorAll('[data-visit-optout]')){x.textContent=optedOut()?'Enable optional visit analytics':'Disable optional visit analytics';x.setAttribute('aria-pressed',String(optedOut()))}}
 async function report(){try{const nav=win.navigator,storage=win.localStorage;if(busy||!shouldTrack({host:win.location.hostname,query:win.location.search,hidden:doc.hidden,dnt:nav.doNotTrack,gpc:nav.globalPrivacyControl,optout:optedOut()}))return;
 const now=Date.now();if(now-Number(storage.getItem(LAST)||0)<60000)return;
 let id=storage.getItem(ID);if(!/^[0-9a-f-]{36}$/i.test(id||'')){id=win.crypto.randomUUID();storage.setItem(ID,id)}
 busy=true;try{await send(id);storage.setItem(LAST,String(now))}finally{busy=false}
 }catch{busy=false}}
 function bind(){if(initial)return;initial=true;paint();doc.addEventListener('click',e=>{if(!e.target.closest?.('[data-visit-optout]'))return;try{const store=win.localStorage;if(optedOut()){store.removeItem(OPT);void report()}else{store.setItem(OPT,'1');store.removeItem(ID);store.removeItem(LAST);forgetFunnelSignup(win)}paint()}catch{}});void report()}
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void report()});win.addEventListener('pageshow',()=>void report());if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
}
if(typeof window!=='undefined'&&typeof document!=='undefined')installVisits();
