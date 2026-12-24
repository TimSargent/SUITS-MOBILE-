import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accountView,resendSeconds,callsignError,validCallsign,mailWait,rememberMailWait,forgetMailWait,rememberRecovery,recoveryPending,forgetRecovery,retryAfterSeconds,mailDeliveryUncertain} from './signup-flow-v1218.mjs';
import {accounts} from './accounts-v070.mjs';
const KEY='suits.cloud.session.v1';
const verified={id:'test-verified-user',email:'test@example.com',email_confirmed_at:'2026-12-23',is_anonymous:false};
const mem=()=>{const m=new Map([[KEY,JSON.stringify({access_token:'fixture',refresh_token:'fixture-refresh',expires_at:Date.now()/1000+3600,user:verified})]]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const initial=()=>({id:'local-fixture',nickname:'Fixture',xp:0,spendable:0,history:[],factions:{},unlocks:{}});
test('Email sign-in, credentials, verification and callsign remain separate account-only stages',()=>{
 assert.deepEqual(accountView('email-login').fields,['email','password']);
 assert.deepEqual(accountView('register').fields,['email','password','confirm']);
 assert.deepEqual(accountView('await-link').fields,[]);
 assert.deepEqual(accountView('claim').fields,['name']);
 assert.equal(accountView('claim').submit,'Finish account setup');
 assert.deepEqual(accountView('login').fields,['name','password']);
 assert.ok(accountView('upgrade-password').factions);
 assert.deepEqual(accountView('reset-sent').fields,[]);
});
test('Reset and verification emails can use a link or code without confusing the screens',()=>{
 assert.equal(accountView('await-link').code,true);
 assert.equal(accountView('reset-sent').code,true);
 assert.deepEqual(accountView('verify').fields,['email','code']);
 assert.deepEqual(accountView('recovery').fields,['email','code','password','confirm']);
});
test('Resend countdown handles the exact address, casing, elapsed time and expiry',()=>{
 const last={address:'test@example.com',at:1000};
 assert.equal(resendSeconds(last,' TEST@EXAMPLE.COM ',1000),60);
 assert.equal(resendSeconds(last,'test@example.com',1501),60);
 assert.equal(resendSeconds(last,'test@example.com',2000),59);
 assert.equal(resendSeconds(last,'test@example.com',61000),0);
 assert.equal(resendSeconds(last,'other@example.com',1000),0);
});
test('Only callsign claim validation/conflicts open the callsign editor; network and permissions remain errors',()=>{
 assert.equal(callsignError({status:400,accountStep:'claim'}),true);
 assert.equal(callsignError({status:409,accountStep:'claim'}),true);
 for(const e of [{status:400},{status:409},{status:403,accountStep:'claim'},{status:503,accountStep:'claim'}])assert.equal(callsignError(e),false);
 for(const n of ['','Guest','a','Bad@name','   '])assert.equal(validCallsign(n),false);
 assert.equal(validCallsign('The Avador'),true);
});
test('First verified account is persisted before returning and resuming does not create or overwrite a profile',async()=>{
 let row=null,creates=0;const store=mem();
 const api=accounts(store,()=>{},async(url,opt)=>{
  if(url.endsWith('/suits-account'))return Response.json({name:'Fixture'});
  if(url.includes('suits_profiles')){
   if(opt.method==='GET')return Response.json(row?[row]:[]);
   creates++;assert.match(opt.headers.Prefer,/resolution=ignore-duplicates/);
   const body=JSON.parse(opt.body);assert.equal(body.user_id,verified.id);
   row={local_id:body.local_id,snapshot:body.snapshot};return Response.json([row]);
  }
  if(url.includes('suits_matches'))return Response.json([]);
  throw Error('Unexpected endpoint');
 });
 const p=await api.restore('Fixture',initial(),verified);
 assert.equal(creates,1);assert.equal(p.accountUid,verified.id);
 const q=await api.restore('Fixture',initial(),verified);
 assert.equal(q.nickname,p.nickname);assert.equal(creates,1);
});
test('An interrupted first profile write can be retried and never returns a ready account prematurely',async()=>{
 let fail=true,writes=0;
 const api=accounts(mem(),()=>{},async(url,opt)=>{
  if(url.endsWith('/suits-account'))return Response.json({name:'Fixture'});
  if(url.includes('suits_profiles')&&opt.method==='GET')return Response.json([]);
  if(url.includes('suits_profiles')){writes++;if(fail)return Response.json({message:'Temporary connection error'},{status:503});return Response.json([{local_id:'local-fixture'}]);}
  throw Error('Unexpected endpoint');
 });
 await assert.rejects(()=>api.restore('Fixture',initial(),verified),/Temporary connection/);
 fail=false;assert.equal((await api.restore('Fixture',initial(),verified)).accountUid,verified.id);assert.equal(writes,2);
});
test('Two browsers racing to initialize one profile reconcile with the winning record',async()=>{
 let calls=0,inserts=0;const api=accounts(mem(),()=>{},async(url,opt)=>{
  if(url.endsWith('/suits-account'))return Response.json({name:'Fixture'});
  if(url.includes('suits_profiles')&&opt.method==='GET')return Response.json(++calls===1?[]:[{local_id:'existing-cloud',snapshot:{xp:100,spendable:15}}]);
  if(url.includes('suits_profiles')){inserts++;return Response.json([])}
  if(url.includes('suits_matches'))return Response.json([]);
  throw Error('Unexpected endpoint');
 });
 const p=await api.restore('Fixture',initial(),verified);
 assert.equal(p.id,'existing-cloud');assert.equal(p.xp,100);assert.equal(inserts,1);
});
test('Unverified identity cannot claim a name or initialize a profile',async()=>{
 const api=accounts(mem(),()=>{},async()=>{throw Error('No network call expected')});
 await assert.rejects(()=>api.restore('Fixture',initial(),{...verified,email_confirmed_at:null}),/Verify your email first/);
});
test('Production form routes existing accounts through server verification and prevents double submission',()=>{
 const html=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8');
 assert.match(html,/accountMode='email-login'/);
 assert.match(html,/syncCloud.signup\(em,pw,'','Diamonds'\)/);
 assert.match(html,/if\(!callsignError\(e\)\)throw e/);
 assert.match(html,/e.preventDefault\(\);if\(accountBusy\)return;setAccountBusy\(true\)/);
 assert.match(html,/function mode\(m\)/);assert.match(html,/mode\('setup-retry'\)/);
 assert.doesNotMatch(html,/mode\('tutorial'\)/);
});

test('tab-scoped waiting survives reload and stores no credential, OTP or callback data',()=>{
 const storage=mem(),now=1000000000,raw=rememberMailWait(storage,'signup',' Fixture@example.com ',{now,accepted:true,retryAfter:120,password:'never',token:'never'});
 assert.deepEqual(Object.keys(raw).sort(),['accepted','address','at','kind','retryUntil']);
 const restored=mailWait(storage,now+1000);
 assert.equal(restored.address,'Fixture@example.com');assert.equal(restored.accepted,true);
 assert.equal(resendSeconds(restored,'fixture@example.com',now+1000),119);
 assert.equal(resendSeconds(restored,'other@example.com',now+1000),0);
 assert.equal(mailWait(storage,now+86400000),null);
 rememberMailWait(storage,'recovery','fixture@example.com',{now,accepted:false});
 assert.equal(mailWait(storage,now+1000).accepted,false);
 forgetMailWait(storage);assert.equal(mailWait(storage,now),null);
});
test('recovery marker is time-limited and bound to the authenticated account',()=>{
 const storage=mem(),now=1000000;
 rememberRecovery(storage,'first',now);assert.equal(recoveryPending(storage,'first',now+1000),true);
 assert.equal(recoveryPending(storage,'second',now+1000),false);
 rememberRecovery(storage,'first',now);assert.equal(recoveryPending(storage,'first',now+3600000),false);
 rememberRecovery(storage,'first',now);forgetRecovery(storage);assert.equal(recoveryPending(storage,'first',now),false);
});
test('resend and recovery share cooldown guard but use correct auth API and server Retry-After',async()=>{
 const requests=[],api=accounts(mem(),()=>{},async(url,opt)=>{
 requests.push({url,body:JSON.parse(opt.body)});
 return Response.json({error_code:'over_email_send_rate_limit',msg:'Too many requests'},{status:429,headers:{'Retry-After':'120'}});
 });
 for(const call of [()=>api.resend('fixture@example.com'),()=>api.reset('fixture@example.com')]){
 await assert.rejects(call,e=>e.status===429&&e.retryAfterSeconds===120&&mailDeliveryUncertain(e));
 }
 assert.match(requests[0].url,/\/resend\?/);assert.equal(requests[0].body.type,'signup');
 assert.match(requests[1].url,/\/recover\?/);assert.equal(requests[1].body.email,'fixture@example.com');
 assert.equal(retryAfterSeconds('120'),120);
 assert.equal(retryAfterSeconds('invalid-date'),undefined);
 assert.equal(retryAfterSeconds('Thu, 01 Jan 1970 00:02:00 GMT',0),120);
});
test('network uncertainty is reported without a false success or automatic second email',async()=>{
 let calls=0;const api=accounts(mem(),()=>{},async()=>{calls++;throw new TypeError('Network failed')});
 await assert.rejects(()=>api.resend('fixture@example.com'),e=>e.network===true&&mailDeliveryUncertain(e));
 assert.equal(calls,1);
});
test('recovery wait has a resend action and no credential collection until the player chooses',()=>{
 assert.equal(accountView('reset-sent').resend,true);
 assert.equal(accountView('recovery').resend,true);
 assert.deepEqual(accountView('reset-sent').fields,[]);
});
