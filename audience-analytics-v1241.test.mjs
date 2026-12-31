import test from 'node:test';
import assert from 'node:assert/strict';
import {audienceSource,internalVisit,browserForSignup,analyticsToken,OPT_KEY,SESSION_KEY,BROWSER_KEY} from './audience-model-v1241.mjs';
import {funnelRows,pct} from './dev-room-audience-v1241.mjs';
import {recordAudienceVisit} from './accounts-v070.mjs';
const url='https://playsuits.app/';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('allowlisted campaign and referrer categories, never raw URLs or campaign identifiers',()=>{
 for(const [q,r,source] of [['?utm_source=IG','','instagram'],['','https://l.instagram.com/path?private=x','instagram'],['','https://www.reddit.com/r/foo','reddit'],['','https://discord.gg/foo','discord'],['','https://google.com/search?q=private','google'],['','https://instagram.com.example.org/','other_referral'],['?utm_source=private@example.org','','other_campaign'],['','https://playsuits.app/accounts-v070.html','direct_unknown'],['','','direct_unknown']])assert.equal(audienceSource(url+q,r),source);
 assert.equal(internalVisit(url+'?analytics-test=1'),true);assert.equal(internalVisit(url+'?release-check=1'),true);assert.equal(internalVisit(url),false);
});
test('optional browser attribution obeys privacy and playtest settings',()=>{
 const s=storage(), env={location:new URL(url),navigator:{},crypto:globalThis.crypto};
 const id=browserForSignup(s,env);assert.match(id,/^[a-f0-9-]{36}$/);assert.equal(browserForSignup(s,env),id);
 for(const patch of [{navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:'1'}},{location:new URL(url+'?playtest=1')},{location:new URL('https://example.com')}])assert.equal(browserForSignup(s,{...env,...patch}),null);
 s.setItem(OPT_KEY,'1');assert.equal(browserForSignup(s,env),null);assert.equal(s.getItem(BROWSER_KEY),id);
});
test('session token is optional and expiration checked',()=>{const s=storage();assert.equal(analyticsToken(s),null);s.setItem(SESSION_KEY,JSON.stringify({access_token:'access',expires_at:Date.now()/1000+300}));assert.equal(analyticsToken(s),'access');s.setItem(SESSION_KEY,JSON.stringify({access_token:'expired',expires_at:0}));assert.equal(analyticsToken(s),null)});
test('recorder sends only minimal fields and falls back for absent migration or expired session',async()=>{
 const calls=[];const mock=async(url,opts)=>{calls.push({url,opts});return {ok:calls.length>1,status:calls.length===1?401:204}};
 await recordAudienceVisit('id',{source:'instagram',interaction:true,token:'token'},mock);
 assert.equal(calls.length,2);assert.equal(calls[0].opts.headers.Authorization,'Bearer token');assert.equal(calls[1].opts.headers.Authorization,undefined);assert.deepEqual(JSON.parse(calls[0].opts.body),{p_browser:'id',p_source:'instagram',p_interaction:true,p_internal:false});
 calls.length=0;await recordAudienceVisit('id',{source:'reddit'},async(url,opts)=>{calls.push({url,opts});return {ok:calls.length>1,status:calls.length===1?404:204}});assert.match(calls[1].url,/suits_record_visit$/);
});
test('funnel rates use eligible browser denominator, zero is not a fabricated percentage',()=>{assert.deepEqual(funnelRows({visitors:10,registrations:5,verified:3,activated:2}).map(x=>x.percent),['100.0%','50.0%','30.0%','20.0%']);assert.equal(pct(0,0),'—');assert.equal(pct(0,5),'0.0%')});
