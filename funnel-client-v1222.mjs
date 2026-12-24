// Optional first-party analytics: no email, fingerprint, IP or URL is recorded.
// Link a new account to a browser only when that browser actually submitted its signup.
export const BROWSER='suits.visit.browser.v1', OPT='suits.visit.optout.v1', PENDING='suits.funnel.signup.v1';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export const STAGES=['account_active','intro_started','intro_completed','intro_skipped','training_started','training_completed','training_exited'];
export function funnelAllowed(win=globalThis.window){
 try{return !!win&&win.location.hostname==='playsuits.app'&&!new URLSearchParams(win.location.search).has('playtest')&&!win.document.hidden&&win.navigator.doNotTrack!=='1'&&!win.navigator.globalPrivacyControl&&win.localStorage.getItem(OPT)!=='1'}catch{return false}
}
export function rememberFunnelSignup(userId,win=globalThis.window){
 if(!uuid(userId)||!funnelAllowed(win))return;
 try{const browser=win.localStorage.getItem(BROWSER);if(uuid(browser))win.localStorage.setItem(PENDING,JSON.stringify({userId,browser}))}catch{}
}
export function pendingFunnelBrowser(userId,win=globalThis.window){
 if(!funnelAllowed(win))return null;
 try{const p=JSON.parse(win.localStorage.getItem(PENDING));return p?.userId===userId&&uuid(p.browser)&&p.browser===win.localStorage.getItem(BROWSER)?p.browser:null}catch{return null}
}
export function forgetFunnelSignup(win=globalThis.window){try{win.localStorage.removeItem(PENDING)}catch{}}
