import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accountView,resendSeconds,callsignError,validCallsign} from './signup-flow-v1218.mjs';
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
