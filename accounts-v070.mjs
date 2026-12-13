const REFERRAL='suits.referral.signup.v1';
const isReferral=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export function captureReferral(storage,url){const code=new globalThis.URL(url).searchParams.get('ref');if(isReferral(code)){try{if(!isReferral(storage.getItem(REFERRAL)))storage.setItem(REFERRAL,code)}catch{}}}
const URL='https://amvuwsogyepmcmankdfh.supabase.co',KEY="sb_publishable_kmU6YV3lKRcpt6eKJjpP5w_wC0TL97f",SESSION='suits.cloud.session.v1',CONSENT='suits.cloud.consent.v1';
export const pvpRealtimeURL=URL.replace(/^https:/,'wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(KEY)+'&vsn=2.0.0';
export function accounts(storage,notify,fetcher=fetch){let session=null,tail=Promise.resolve(),active=null,refreshing=null;
function read(k){try{return JSON.parse(storage.getItem(k))}catch{return null}}function write(k,v){storage.setItem(k,JSON.stringify(v))}
async function req(path,body,token,method='POST',prefer=''){let headers={apikey:KEY,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;if(prefer)headers.Prefer=prefer;let controller=path==='/functions/v1/suits-pvp'&&typeof AbortController!=='undefined'?new AbortController():null,timer=controller?setTimeout(()=>controller.abort(),12000):null;let res,j;try{res=await fetcher(URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),...(controller?{signal:controller.signal}:{})});j=await res.json().catch(e=>{if(controller?.signal.aborted)throw e;return null});}catch(e){if(controller?.signal.aborted)throw Object.assign(Error('Connection timed out; synchronizing match'),{network:true});throw e;}finally{if(timer!==null)clearTimeout(timer);}if(!res.ok)throw Object.assign(Error(j?.error_description||j?.msg||j?.message||j?.error||'Request failed ('+res.status+')'),{status:res.status,code:j?.error_code||j?.code});return j}
function set(s){if(!s?.access_token||!s?.user?.id)throw Error('No authenticated session');session={...s,expires_at:Date.now()/1000+s.expires_in};write(SESSION,session);return session}
function refresh(old){
 if(!refreshing){
  const renew=async()=>{
   const current=read(SESSION)||old;
   if(current.user?.id!==old.user?.id)throw Object.assign(Error('The active account changed'),{status:401});
   if(current.refresh_token!==old.refresh_token&&current.expires_at>Date.now()/1000+60)return (session=current);
   const next=await req('/auth/v1/token?grant_type=refresh_token',{refresh_token:current.refresh_token});
   return set({...next,user:next.user||current.user});
  };
  const locks=globalThis.navigator?.locks;
  refreshing=(locks?locks.request(SESSION,renew):renew()).finally(()=>{refreshing=null});
 }
 return refreshing;
}
async function auth(){
 const stored=read(SESSION);
 session=!session||stored?.user?.id===session.user.id?stored:session;
 if(!session)return null;
 if(refreshing)return refreshing;
 return session.expires_at>Date.now()/1000+60?session:refresh(session);
}
async function user(){
 let a=await auth();
 if(!a)return null;
 try{return await req('/auth/v1/user',undefined,a.access_token,'GET')}
 catch(e){
  if(e.status!==401||!a.refresh_token)throw e;
  a=await refresh(a);
  return req('/auth/v1/user',undefined,a.access_token,'GET');
 }
}
async function claim(name){let a=await auth();if(!a)throw Error('Sign in first');return req('/functions/v1/suits-account',{action:'claim',name},a.access_token)}
async function restore(name,local,verifiedUser){let u=verifiedUser||await user(),a=await auth();if(!u||a?.user?.id!==u.id||u.is_anonymous||!u.email_confirmed_at)throw Error('Verify your email first');let c=await claim(name);let uid=u.id;let rows=await req('/rest/v1/suits_profiles?user_id=eq.'+uid+'&select=*',undefined,a.access_token,'GET');let existing=rows?.[0],history=[];if(existing){for(let offset=0;;offset+=500){let batch=await req('/rest/v1/suits_matches?user_id=eq.'+uid+'&select=payload&order=played_at.asc&limit=500&offset='+offset,undefined,a.access_token,'GET');history.push(...batch.map(m=>m.payload));if(batch.length<500)break}}
let p=existing?{...existing.snapshot,history,id:existing.local_id}:local; if(existing&&local?.accountUid===uid&&local.id===existing.local_id&&local.history?.length>=history.length&&local.xp>=p.xp&&history.every(m=>local.history.some(x=>x.id===m.id)))p=local; if(!p)throw Error('Local profile unavailable');if(existing?.snapshot?.founderCpPlaytest===true)p.founderCpPlaytest=true;else delete p.founderCpPlaytest;p.nickname=c.name;p.onboarded=true;p.accountUid=uid;active=uid;return p}
async function push(p){let a=await auth();if(!active||a?.user?.id!==active)return;let {history,...snapshot}=p;await req('/rest/v1/suits_profiles?on_conflict=user_id',{user_id:active,nickname:p.nickname,local_id:p.id,snapshot,updated_at:new Date().toISOString()},a.access_token,'POST','resolution=merge-duplicates,return=minimal');let rows=(history||[]).filter(m=>m.id&&m.date&&m.version).map(m=>({user_id:active,match_id:m.id,version:m.version,faction:m.faction,opponent:m.opponent,outcome:m.outcome,difficulty:m.difficulty,xp:m.xp,rounds:m.rounds,played_at:m.date,payload:m}));for(let i=0;i<rows.length;i+=25)await req('/rest/v1/suits_matches?on_conflict=user_id,match_id',rows.slice(i,i+25),a.access_token,'POST','resolution=ignore-duplicates,return=minimal');notify('Cloud saved · '+rows.length+' matches')}
function sync(p){if(!active)return Promise.resolve();let copy=JSON.parse(JSON.stringify(p));tail=tail.catch(()=>{}).then(()=>push(copy)).catch(e=>notify('Cloud save failed · local copy retained: '+e.message));return tail}
return {async comms(body){let a=await auth();if(!a)throw Error('Sign in to SUITS first');return req('/rest/v1/rpc/suits_war_comms',{b:body},a.access_token)},async referralStatus(){let a=await auth();if(!a)throw Error('Sign in to SUITS first');return req('/rest/v1/rpc/suits_referral_status',{},a.access_token)},async tableMatch(body){let a=await auth();if(!a)throw Error('Sign in to SUITS first');return req('/functions/v1/suits-tables',body,a.access_token)},async tables(body){let a=await auth();if(!a)throw Error('Sign in to SUITS first');return req('/rest/v1/rpc/suits_table_lobby',{b:body},a.access_token)},async devRoom(body){let a=await auth();if(!a)throw Object.assign(Error('Sign in to SUITS first'),{status:401});return req('/functions/v1/suits-dev-room',body,a.access_token)},async multiplayer(body){let a=await auth();if(!a)throw Error('Sign in to SUITS first');return req('/functions/v1/suits-pvp',body,a.access_token)},auth,user,restore,sync,flush:()=>tail,enabled:()=>!!active,enable:sync,disable:()=>notify('Account cloud saves are required'),async signup(email,password,name,faction){let referral=null;try{referral=storage.getItem(REFERRAL)}catch{}const result=await req('/auth/v1/signup?redirect_to='+encodeURIComponent("https://playsuits.app/accounts-v070.html"),{email,password,data:{suits_screen_name:name,suits_preferred_faction:faction,...(isReferral(referral)?{suits_referral:referral}:{})}});try{storage.removeItem(REFERRAL)}catch{}return result},async resend(email,type='signup'){return req('/auth/v1/resend?redirect_to='+encodeURIComponent("https://playsuits.app/accounts-v070.html"),{email,type})},async emailLogin(email,password){return set(await req('/auth/v1/token?grant_type=password',{email,password}))},async login(name,password){return set(await req('/functions/v1/suits-account',{action:'login',name,password}))},async upgradeEmail(email){let a=await auth();if(!a)throw Error('Original browser session not found');return req('/auth/v1/user',{email},a.access_token,'PUT')},async upgradePassword(password){let a=await auth(),u=await user();if(!u?.email_confirmed_at)throw Error('Verify email first');await req('/auth/v1/user',{password},a.access_token,'PUT');return set({...await req('/auth/v1/token?grant_type=refresh_token',{refresh_token:a.refresh_token}),user:await user()})},async reset(email){return req('/auth/v1/recover?redirect_to='+encodeURIComponent("https://playsuits.app/accounts-v070.html"),{email})},async verify(email,token,type='signup'){return set(await req('/auth/v1/verify',{email,token,type}))},async acceptRecovery(access,refresh,expires){let u=await req('/auth/v1/user',undefined,access,'GET');if(!u?.email_confirmed_at)throw Error('Email not verified');return set({access_token:access,refresh_token:refresh,expires_in:expires,user:u})},async changePassword(password){let a=await auth();return req('/auth/v1/user',{password},a.access_token,'PUT')},async logout(){await tail;let a=await auth();if(a)await req('/auth/v1/logout',{},a.access_token);active=null;session=null;storage.removeItem(SESSION)},consent(v){write(CONSENT,!!v)}}}
