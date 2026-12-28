import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {acquisition,analyticsBrowser,shouldTrack,cleanHost,VISIT_ID,VISIT_OPT,LANDING} from './visit-attribution-v2.mjs';
import {installVisits} from './site-visit-v1163.mjs';
import {recordSiteVisitV2} from './accounts-v070.mjs';
import {acquisitionValues} from './dev-room-today-v1163.mjs';
const id='12345678-1234-4234-8234-123456789abc';
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}};
test('collects sanitized domain and UTM tags without paths, credentials, hashes, or other query parameters',()=>{
 const data=acquisition({query:'?utm_source=Reddit&utm_medium=social&utm_campaign=Founders_01&email=secret@example.com&ref=1234',referrer:'https://www.reddit.com/r/cardgames/?private=secret#token'});
 assert.deepEqual(data,{p_referrer:'www.reddit.com',p_source:'reddit',p_medium:'social',p_campaign:'founders_01'});
 for(const value of ['evil@example.com','https://example.com/a','x'.repeat(65),'A B','<script>'])assert.equal(acquisition({query:'?utm_campaign='+encodeURIComponent(value)}).p_campaign,null);
 assert.equal(cleanHost('playsuits.app'),null);assert.equal(cleanHost('sub.playsuits.app'),null);
 assert.equal(cleanHost('127.0.0.1'),null);assert.equal(acquisition({query:'?ref='+id}).p_source,'player-referral');
});
test('remembers external domain through root redirect and rejects expired/invalid landing capture',()=>{
 const landing={host:'www.google.com',at:1000};
 assert.equal(acquisition({referrer:'https://playsuits.app/',landing,now:1001}).p_referrer,'www.google.com');
 assert.equal(acquisition({referrer:'https://playsuits.app/',landing,now:1801000}).p_referrer,null);
 assert.equal(acquisition({landing:{host:'example.com/path',at:1000},now:1001}).p_referrer,null);
});
test('root redirect preserves query and hash without storing either in analytics',()=>{
 const html=readFileSync('index.html','utf8'),script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('const target=new URL'));
 const localStorage=storage(),sessionStorage=storage();let redirected;
 const run=(prefs={})=>vm.runInNewContext(script,{URL,URLSearchParams,Date,document:{referrer:'https://reddit.com/private/path?secret=1'},navigator:prefs,localStorage,sessionStorage,location:{hostname:'playsuits.app',search:'?utm_source=reddit',hash:'#secret',href:'https://playsuits.app/?utm_source=reddit#secret',replace:url=>redirected=url}});
 run();assert.equal(JSON.parse(sessionStorage.getItem(LANDING)).host,'reddit.com');assert.ok(!sessionStorage.getItem(LANDING).includes('secret'));
 assert.ok(redirected.includes('utm_source=reddit'));assert.ok(redirected.endsWith('#secret'));
 sessionStorage.removeItem(LANDING);run({globalPrivacyControl:true});assert.equal(sessionStorage.getItem(LANDING),null);
});
test('account-linking only uses an opted-in valid production browser',()=>{
 const s=storage(),loc={hostname:'playsuits.app',search:''};s.setItem(VISIT_ID,id);assert.equal(analyticsBrowser(s,loc,{}),id);
 for(const nav of [{doNotTrack:'1'},{globalPrivacyControl:true}])assert.equal(analyticsBrowser(s,loc,nav),null);
 assert.equal(analyticsBrowser(s,{...loc,search:'?playtest=1'},{}),null);assert.equal(analyticsBrowser(s,{hostname:'localhost'},{}),null);
 s.setItem(VISIT_OPT,'1');assert.equal(analyticsBrowser(s,loc,{}),null);
 assert.equal(shouldTrack({host:'playsuits.app',hidden:true}),false);
});
function fake({gpc=false,hidden=false,webdriver=false,send}={}){
 const ls=storage(),ss=storage(),handlers={},win={localStorage:ls,sessionStorage:ss,location:{hostname:'playsuits.app',search:'?utm_source=reddit'},navigator:{globalPrivacyControl:gpc,webdriver},crypto:{randomUUID:()=>id},addEventListener:(n,f)=>handlers[n]=f};
 const doc={hidden,readyState:'complete',referrer:'https://reddit.com/a',querySelectorAll:()=>[],addEventListener:(n,f)=>handlers[n]=f};
 const calls=[];let now=2000000;
 const tracker=installVisits({win,doc,clock:()=>now,send:send||((...args)=>{calls.push(args);return Promise.resolve()})});
 return {ls,ss,handlers,doc,win,tracker,calls,advance:ms=>now+=ms};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('only trusted engagement upgrades an initial visit; refresh and rapid clicks are throttled',async()=>{
 const f=fake();await tick();assert.equal(f.calls.length,1);assert.equal(f.calls[0][1].p_engaged,false);
 f.handlers.pointerdown({isTrusted:false});await tick();assert.equal(f.calls.length,1);
 f.handlers.pointerdown({isTrusted:true});await tick();assert.equal(f.calls.length,2);assert.equal(f.calls[1][1].p_engaged,true);
 f.handlers.keydown({isTrusted:true});f.handlers.pageshow();await tick();assert.equal(f.calls.length,2);
 f.advance(60000);f.handlers.keydown({isTrusted:true});await tick();assert.equal(f.calls.length,3);
});
test('engagement during an in-flight first request is not lost',async()=>{
 let done;const calls=[];const f=fake({send:(id,p)=>{calls.push(p);return calls.length===1?new Promise(resolve=>done=resolve):Promise.resolve()}});
 f.handlers.pointerdown({isTrusted:true});assert.equal(calls.length,1);done();await tick();assert.equal(calls.length,2);assert.equal(calls[1].p_engaged,true);
});
test('privacy signals and hidden tabs send no analytics; webdriver is explicitly marked',async()=>{
 const g=fake({gpc:true}),h=fake({hidden:true}),a=fake({webdriver:true});await tick();
 assert.equal(g.calls.length,0);assert.equal(h.calls.length,0);assert.equal(a.calls[0][1].p_automated,true);
 const f=fake();await tick();f.handlers.click({target:{closest:()=>true}});assert.equal(f.ls.getItem(VISIT_OPT),'1');assert.equal(f.ls.getItem(VISIT_ID),null);
 f.handlers.pointerdown({isTrusted:true});await tick();assert.equal(f.calls.length,1);
});
test('network payload targets v2 RPC and sends no identity or personal referrer URL',async()=>{
 let request;await recordSiteVisitV2(id,{...acquisition({query:'?utm_source=reddit',referrer:'https://reddit.com/private'}),p_engaged:true,p_automated:false},async(url,opts)=>{request={url,opts};return {ok:true}});
 assert.ok(request.url.endsWith('/rpc/suits_record_visit_v2'));const body=JSON.parse(request.opts.body);assert.equal(body.p_browser,id);assert.equal(body.p_referrer,'reddit.com');assert.ok(!request.opts.body.includes('private'));assert.equal(request.opts.keepalive,true);
});
test('dashboard conversion counts linked browsers, not accounts or raw visits',()=>{
 const v=acquisitionValues({eligibleBrowsers:8,convertedBrowsers:2,registrations:3,firstMatchPlayers:1,botSessions:20});
 assert.equal(v.conversion,'25.0%');assert.equal(v.botSessions,'20');assert.equal(acquisitionValues({eligibleBrowsers:0}).conversion,'—');
});
