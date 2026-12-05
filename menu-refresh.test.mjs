import test from 'node:test';
import assert from 'node:assert/strict';
import {accounts} from './accounts-v070.mjs';
const KEY='suits.cloud.session.v1';
const user={id:'player',email_confirmed_at:'2026-12-03'};
const existing={access_token:'current',refresh_token:'refresh',user,expires_at:Date.now()/1000+3600};
const memory=initial=>{const map=new Map(initial?[[KEY,JSON.stringify(initial)]]:[]);return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};

test('a new page verifies and restores the same signed-in player without credentials',async()=>{
 const paths=[], storage=memory(existing), local={id:'local',accountUid:user.id,nickname:'Tester',xp:25,history:[]};
 const api=accounts(storage,()=>{},async(url,req)=>{
  paths.push(new URL(url).pathname);
  assert.equal(req.headers.Authorization,'Bearer current');
  if(url.endsWith('/user'))return Response.json(user);
  if(url.endsWith('/suits-account'))return Response.json({name:'Tester'});
  if(url.includes('suits_profiles'))return Response.json([{snapshot:{xp:20},local_id:'local'}]);
  if(url.includes('suits_matches'))return Response.json([]);
  throw Error(url);
 });
 const verified=await api.user();
 assert.equal(await api.restore(local.nickname,local,verified),local);
 assert.equal(api.enabled(),true);
 assert.equal(local.xp,25);
 assert.deepEqual(paths,['/auth/v1/user','/functions/v1/suits-account','/rest/v1/suits_profiles','/rest/v1/suits_matches']);
});

test('parallel requests share one rotating refresh token and persist it for reload',async()=>{
 let count=0;
 const storage=memory({...existing,expires_at:0});
 const mock=async(url,req)=>{
  if(url.includes('grant_type=refresh_token')){
   assert.equal(JSON.parse(req.body).refresh_token,'refresh');
   count++;
   await new Promise(resolve=>setTimeout(resolve,10));
   return Response.json({access_token:'new',refresh_token:'rotated',expires_in:3600,user});
  }
  assert.equal(req.headers.Authorization,'Bearer new');
  return Response.json(user);
 };
 const first=accounts(storage,()=>{},mock);
 await Promise.all([first.user(),first.user(),first.auth()]);
 const newPage=accounts(storage,()=>{},mock);
 assert.equal((await newPage.auth()).refresh_token,'rotated');
 assert.equal(count,1);
});

test('a rejected access token can be renewed once without entering a password',async()=>{
 let refreshes=0;
 const storage=memory(existing);
 const api=accounts(storage,()=>{},async(url,req)=>{
  if(url.includes('grant_type=refresh_token')){
   refreshes++;
   return Response.json({access_token:'new',refresh_token:'rotated',expires_in:3600,user});
  }
  return req.headers.Authorization==='Bearer current'?Response.json({msg:'Token expired'},{status:401}):Response.json(user);
 });
 assert.equal((await api.user()).id,user.id);
 assert.equal(refreshes,1);
});

test('no saved session stays signed out; a revoked token keeps the server reason',async()=>{
 const empty=accounts(memory(),()=>{},()=>{throw Error('Unexpected request')});
 assert.equal(await empty.user(),null);
 const revoked=accounts(memory({...existing,expires_at:0}),()=>{},async()=>Response.json({error_code:'refresh_token_not_found'},{status:400}));
 await assert.rejects(revoked.user(),{status:400,code:'refresh_token_not_found'});
});

test('playtest access follows the server even when a newer local profile is restored',async()=>{
 const initial={id:'local',accountUid:user.id,nickname:'Tester',xp:25,spendable:12,unlocks:{Verd:['growth']},history:[]};
 const storage=memory(existing);
 for(const grant of [true,false]){
  const local={...initial,...(!grant?{founderCpPlaytest:true}:{})};
  const api=accounts(storage,()=>{},async(url)=>{
   if(url.endsWith('/user'))return Response.json(user);
   if(url.endsWith('/suits-account'))return Response.json({name:'Tester'});
   if(url.includes('suits_profiles'))return Response.json([{snapshot:{xp:20,...(grant?{founderCpPlaytest:true}:{})},local_id:'local'}]);
   if(url.includes('suits_matches'))return Response.json([]);
   throw Error(url);
  });
  const p=await api.restore(local.nickname,local,user);
  assert.equal(p,local);
  assert.equal(p.founderCpPlaytest,grant?true:undefined);
  assert.equal(p.xp,25);
  assert.equal(p.spendable,12);
  assert.deepEqual(p.unlocks,{Verd:['growth']});
 }
});
