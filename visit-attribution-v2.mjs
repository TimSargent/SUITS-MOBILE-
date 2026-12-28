// Optional, first-party analytics. Never store URLs, auth tokens, IPs, or raw user agents.
export const VISIT_ID='suits.visit.browser.v1', VISIT_OPT='suits.visit.optout.v1', LANDING='suits.visit.landing.v2';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validBrowser=id=>uuid.test(id||'');
export function shouldTrack({host,query='',hidden=false,dnt,gpc,optout=false}){
 return host==='playsuits.app'&&!hidden&&!gpc&&String(dnt)!=='1'&&!optout&&!new URLSearchParams(query).has('playtest');
}
export function analyticsBrowser(storage,location=globalThis.location,nav=globalThis.navigator){
 try{if(!shouldTrack({host:location?.hostname,query:location?.search,dnt:nav?.doNotTrack,gpc:nav?.globalPrivacyControl,optout:storage.getItem(VISIT_OPT)==='1'}))return null;
 const id=storage.getItem(VISIT_ID);return validBrowser(id)?id:null;}catch{return null}
}
export function cleanTag(value){const s=typeof value==='string'?value.trim().toLowerCase():'';return /^[a-z0-9][a-z0-9_.-]{0,63}$/.test(s)?s:null}
export function cleanHost(value){const s=typeof value==='string'?value.toLowerCase().replace(/\.$/,''):'';return s.length<=253&&s!=='playsuits.app'&&!s.endsWith('.playsuits.app')&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(s)?s:null}
export function referrerHost(referrer){try{const u=new URL(referrer);return ['http:','https:'].includes(u.protocol)?cleanHost(u.hostname):null}catch{return null}}
export function acquisition({query='',referrer='',landing=null,now=Date.now()}={}){
 const p=new URLSearchParams(query),host=referrerHost(referrer)||(landing&&Number.isFinite(landing.at)&&now>=landing.at&&now-landing.at<1800000?cleanHost(landing.host):null);
 return {p_referrer:host,p_source:cleanTag(p.get('utm_source'))||(validBrowser(p.get('ref'))?'player-referral':null),p_medium:cleanTag(p.get('utm_medium')),p_campaign:cleanTag(p.get('utm_campaign'))};
}
