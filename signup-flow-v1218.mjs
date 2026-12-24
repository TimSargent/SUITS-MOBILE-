// Account-only presentation states; onboarding/tutorial starts elsewhere.
const views=Object.freeze({
 'email-login':{title:'Sign in',description:'Continue to your SUITS account.',fields:['email','password'],submit:'Sign in',switch:'Create account',alternate:'Use callsign instead',reset:true,resend:true},
 login:{title:'Sign in with callsign',description:'Use your existing SUITS callsign and password.',fields:['name','password'],submit:'Sign in',switch:'Create account',alternate:'Use email instead',reset:true,legacy:true},
 register:{title:'Create account',description:'Use an email you can access to secure your collection.',fields:['email','password','confirm'],submit:'Create account',switch:'Back to sign in',privacy:true,resend:true},
 'await-link':{title:'Check your email',description:'Open the latest verification link, then return to SUITS. Check spam or junk if it hasn’t arrived.',fields:[],submit:'I’ve verified — sign in',switch:'Use a different email',destination:true,resend:true,code:true},
 verify:{title:'Verify email',description:'Enter the code if your email contains one, or open its verification link.',fields:['email','code'],submit:'Verify email',switch:'Back to sign in',resend:true},
 claim:{title:'Choose your callsign',description:'Email verified. Choose your public player name to finish setting up your account.',fields:['name'],submit:'Finish account setup',switch:'Sign out'},
 reset:{title:'Reset password',description:'We’ll send recovery instructions to your account email.',fields:['email'],submit:'Send recovery email',switch:'Back to sign in'},
 'reset-sent':{title:'Check your email',description:'Open the latest recovery link to set a new password. Check spam or junk if it hasn’t arrived.',fields:[],submit:'Back to sign in',destination:true,code:true,resend:true},
 recovery:{title:'Reset password',description:'Enter your recovery code and choose a new password.',fields:['email','code','password','confirm'],submit:'Reset password',switch:'Back to sign in',resend:true},
 'new-password':{title:'Set a new password',description:'Choose a new password for your existing account.',fields:['password','confirm'],submit:'Update password',switch:'Sign out'},
 resend:{title:'Resend verification',description:'Enter the email you originally registered with.',fields:['email'],submit:'Send verification email',switch:'Back to sign in'},
 upgrade:{title:'Recover existing profile',description:'Verify your email without creating a new account. Keep this original browser session.',fields:['email'],submit:'Send verification email',switch:'Back to sign in'},
 'upgrade-password':{title:'Secure existing profile',description:'Choose your callsign and a password to preserve your original progress.',fields:['name','password','confirm'],submit:'Save account',switch:'Back to sign in',factions:true},
 'setup-retry':{title:'Finish account setup',description:'Your email is verified. Retry loading your profile and starter collection.',fields:[],submit:'Retry setup',switch:'Sign out'},
});
export function accountView(mode){return views[mode]||views['email-login']}
export function resendSeconds(last,address,now=Date.now()){
 const normalized=String(address||'').trim().toLowerCase();
 return normalized&&String(last?.address||'').trim().toLowerCase()===normalized?Math.max(0,Math.ceil(((Number.isFinite(last.retryUntil)?Math.max(last.at+60000,last.retryUntil):last.at+60000)-now)/1000)):0;
}
export function callsignError(error){return error?.accountStep==='claim'&&(error.status===400||error.status===409)}
export function validCallsign(name){return typeof name==='string'&&/^[A-Za-z0-9_ -]{3,24}$/.test(name.trim())&&name.trim().toLowerCase()!=='guest'}

// Only the email address, flow and cooldown live in tab-scoped storage.
// No password, OTP, token, account credentials, or durable analytics here.
const EMAIL_WAIT_KEY='suits.email.wait.v1219', RECOVERY_KEY='suits.recovery.pending.v1219';
const MAIL_TTL=24*60*60*1000, RECOVERY_TTL=60*60*1000;
const validAddress=address=>typeof address==='string'&&address.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address);
const read=(storage,key)=>{try{return JSON.parse(storage?.getItem(key))}catch{return null}};
const write=(storage,key,value)=>{try{storage?.setItem(key,JSON.stringify(value))}catch{}};
const remove=(storage,key)=>{try{storage?.removeItem(key)}catch{}};
export function mailWait(storage,now=Date.now()){
 const p=read(storage,EMAIL_WAIT_KEY);
 if(!p||!['signup','recovery'].includes(p.kind)||!validAddress(p.address)||!Number.isFinite(p.at)||p.at>now||now-p.at>=MAIL_TTL){remove(storage,EMAIL_WAIT_KEY);return null}
 return {kind:p.kind,address:p.address,at:p.at,retryUntil:Number.isFinite(p.retryUntil)?Math.min(p.retryUntil,p.at+MAIL_TTL):p.at+60000,accepted:p.accepted===true};
}
export function rememberMailWait(storage,kind,address,{now=Date.now(),retryAfter=60,accepted=true}={}){
 const p={kind,address:String(address).trim(),at:now,retryUntil:now+Math.max(60,Math.min(MAIL_TTL/1000,Number(retryAfter)||60))*1000,accepted:accepted===true};
 if(['signup','recovery'].includes(kind)&&validAddress(p.address))write(storage,EMAIL_WAIT_KEY,p);
 return p;
}
export function forgetMailWait(storage){remove(storage,EMAIL_WAIT_KEY)}
export function rememberRecovery(storage,uid,now=Date.now()){if(typeof uid==='string'&&uid)write(storage,RECOVERY_KEY,{uid,at:now})}
export function recoveryPending(storage,uid,now=Date.now()){
 const p=read(storage,RECOVERY_KEY);
 if(p&&p.uid===uid&&Number.isFinite(p.at)&&p.at<=now&&now-p.at<RECOVERY_TTL)return true;
 remove(storage,RECOVERY_KEY);return false;
}
export function forgetRecovery(storage){remove(storage,RECOVERY_KEY)}
export function emailThrottled(error){return error?.status===429||['over_email_send_rate_limit','over_request_rate_limit'].includes(error?.code)}
export function mailDeliveryUncertain(error){return emailThrottled(error)||error?.network===true||error?.status>=500}
export function retryAfterSeconds(value,now=Date.now()){
 if(value==null||String(value).trim()==='')return undefined;
 const s=String(value).trim();
 if(/^\d+$/.test(s))return Math.max(0,Math.min(86400,Number(s)));
 const t=Date.parse(s);return Number.isFinite(t)?Math.max(0,Math.min(86400,Math.ceil((t-now)/1000))):undefined;
}
