// Optional first-party analytics. Never send a URL, email, raw IP or user-agent.
export const BROWSER_KEY='suits.visit.browser.v1',OPT_KEY='suits.visit.optout.v1',SESSION_KEY='suits.cloud.session.v1';
export const isBrowserId=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const sources=new Set(['instagram','reddit','discord','google','facebook','youtube','tiktok','x','bing','newsletter','referral']);
const mapped={'ig':'instagram','fb':'facebook','twitter':'x','x.com':'x','email':'newsletter'};
const domains={instagram:['instagram.com'],reddit:['reddit.com','redd.it'],discord:['discord.com','discord.gg'],google:['google.com'],facebook:['facebook.com','fb.com'],youtube:['youtube.com','youtu.be'],tiktok:['tiktok.com'],x:['x.com','twitter.com','t.co'],bing:['bing.com']};
export function audienceSource(url,referrer=''){
 try{
  const u=new URL(url),raw=u.searchParams.get('utm_source');
  if(raw){const s=raw.toLowerCase().trim();return sources.has(mapped[s]||s)?mapped[s]||s:'other_campaign'}
  if(!referrer)return 'direct_unknown';
  const r=new URL(referrer);if(r.hostname===u.hostname||r.hostname==='playsuits.app')return 'direct_unknown';
  for(const [s,ds] of Object.entries(domains))if(ds.some(d=>r.hostname===d||r.hostname.endsWith('.'+d)))return s;
  return 'other_referral';
 }catch{return 'direct_unknown'}
}
export function internalVisit(url){try{const q=new URL(url).searchParams;return q.has('release-check')||q.has('analytics-test')}catch{return false}}
export function allowedAnalytics(storage,navigator,location){
 try{return location?.hostname==='playsuits.app'&&!new URLSearchParams(location.search).has('playtest')&&storage.getItem(OPT_KEY)!=='1'&&!navigator?.globalPrivacyControl&&navigator?.doNotTrack!=='1'}catch{return false}
}
export function browserForSignup(storage,{navigator=globalThis.navigator,location=globalThis.location,crypto=globalThis.crypto}={}){
 if(!allowedAnalytics(storage,navigator,location))return null;
 try{let id=storage.getItem(BROWSER_KEY);if(!isBrowserId(id)){id=crypto.randomUUID();storage.setItem(BROWSER_KEY,id)}return isBrowserId(id)?id:null}catch{return null}
}
export function analyticsToken(storage){try{const s=JSON.parse(storage.getItem(SESSION_KEY));return typeof s?.access_token==='string'&&s.expires_at>Date.now()/1000+10?s.access_token:null}catch{return null}}
