import {recordAudienceVisit} from './accounts-v070.mjs?v=1241-audience';
import {BROWSER_KEY,OPT_KEY,isBrowserId,audienceSource,internalVisit,analyticsToken} from './audience-model-v1241.mjs';
const LAST='suits.visit.last.v1';
export function shouldTrack({host,query='',hidden=false,dnt,gpc,optout=false}){return host==='playsuits.app'&&!hidden&&!gpc&&dnt!=='1'&&!optout&&!new URLSearchParams(query).has('playtest')}
export function installVisits({win=window,doc=document,send=recordAudienceVisit}={}){
 let busy=false,initial=false,interaction=false,reportedInteraction=false,reportedAuth=false;
 let source=audienceSource(win.location.href,doc.referrer);const internal=internalVisit(win.location.href);
 try{const landing=win.sessionStorage.getItem('suits.audience.landing.v1');win.sessionStorage.removeItem('suits.audience.landing.v1');if(source==='direct_unknown'&&['instagram','reddit','discord','google','facebook','youtube','tiktok','x','bing','other_referral'].includes(landing))source=landing}catch{}
 function optedOut(){try{return win.localStorage.getItem(OPT_KEY)==='1'}catch{return true}}
 function paint(){for(const x of doc.querySelectorAll('[data-visit-optout]')){x.textContent=optedOut()?'Enable optional visit analytics':'Disable optional visit analytics';x.setAttribute('aria-pressed',String(optedOut()))}}
 async function report(){try{const nav=win.navigator,storage=win.localStorage;if(busy||!shouldTrack({host:win.location.hostname,query:win.location.search,hidden:doc.hidden,dnt:nav.doNotTrack,gpc:nav.globalPrivacyControl,optout:optedOut()}))return;
 const token=analyticsToken(storage),upgrade=interaction&&!reportedInteraction||!!token&&!reportedAuth;
 const now=Date.now();if(!upgrade&&now-Number(storage.getItem(LAST)||0)<60000)return;
 let id=storage.getItem(BROWSER_KEY);if(!isBrowserId(id)){id=win.crypto.randomUUID();storage.setItem(BROWSER_KEY,id)}
 const currentInteraction=interaction;busy=true;try{await send(id,{source,interaction:currentInteraction,internal,token});storage.setItem(LAST,String(now));reportedInteraction||=currentInteraction;reportedAuth||=!!token}finally{busy=false;if(interaction&&!reportedInteraction&&currentInteraction!==interaction)void report()}
 }catch{}}
 function bind(){if(initial)return;initial=true;paint();doc.addEventListener('click',e=>{if(!e.target.closest?.('[data-visit-optout]'))return;try{const store=win.localStorage;if(optedOut()){store.removeItem(OPT_KEY);void report()}else{store.setItem(OPT_KEY,'1');store.removeItem(BROWSER_KEY);store.removeItem(LAST);reportedInteraction=false;reportedAuth=false}paint()}catch{}});void report()}
 function human(e){if(e.isTrusted&&!interaction&&!e.target.closest?.('[data-visit-optout]')){interaction=true;void report()}}
 doc.addEventListener('pointerdown',human,{passive:true});doc.addEventListener('keydown',human);
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void report()});win.addEventListener('pageshow',()=>void report());
 // Re-check when account verification/login completes in the same document.
 win.setInterval(()=>{if(!doc.hidden)void report()},30000);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
}
if(typeof window!=='undefined'&&typeof document!=='undefined')installVisits();
