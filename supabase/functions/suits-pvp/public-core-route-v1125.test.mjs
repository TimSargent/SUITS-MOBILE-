import test from 'node:test';import assert from 'node:assert/strict';import {ALL_FACTIONS} from './suits-core.mjs';import {onlineView,forfeitOnline,startOnline,advanceOnlineClock} from './pvp-core-adapter-v1115.mjs';
import {beginTrace} from './match-replay-v1075.mjs';
const p1='00000000-0000-4000-8000-000000000001',p2='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000003';let row,handler;const progression=new Map();const mastered={accountXp:10000,factionXp:{},wins:35,sessions:4,crystallineUnlocked:true,legacyUnlocks:{},founderCpPlaytest:false};
globalThis.Deno={env:{get:()=> 'https://example.test'},serve:f=>{handler=f;}};
const original=globalThis.fetch;
const resp=x=>new Response(JSON.stringify(x),{status:200});
globalThis.fetch=async (url,opt={})=>{const u=new URL(url),q=u.searchParams,path=u.pathname;const b=opt.body?JSON.parse(opt.body):null;
 if(path==='/auth/v1/user')return resp({id:opt.headers.Authorization.slice(7),email_confirmed_at:'now'});
 if(path.endsWith('/suits_accounts'))return resp([{screen_name:'Test'}]);
 if(path.endsWith('/suits_pvp_presence'))return resp([{user_id:p2}]);
 if(path.endsWith('/rpc/suits_progression_for'))return resp(progression.get(b.p_user)??mastered);
 if(path.endsWith('/suits_profiles'))return resp([p1,p2].map(user_id=>({user_id,snapshot:{founderCpPlaytest:true}})));
 if(path.endsWith('/suits_skill_results'))return resp([]);
 if(path.endsWith('/suits_deck_loadouts'))return resp([
  {user_id:p1,data:{active:'verd-test',decks:[{id:'verd-test',name:'Verd test',faction:'Verd',abilities:['boomerang'],cardSelections:{13:'VERD-01-00001-13'}}]}},
  {user_id:p2,data:{active:'diamond-test',decks:[{id:'diamond-test',name:'Diamond test',faction:'Diamonds',abilities:['shield-breaker']}]}},
 ]);

 if(path.endsWith('/suits_pvp_matches')){if(opt.method==='POST'){row={id,version:0,created_at:new Date().toISOString(),...b};return resp([row]);}if(opt.method==='PATCH'){if(q.has('version')&&q.get('version')!=='eq.'+row.version)return resp([]);row={...row,...b};return resp([row]);}return resp(row?[row]:[]);}
 throw Error('Unexpected mock REST '+path);
};
await import('./index.ts');
const call=async (uid,b)=>{const r=await handler(new Request('https://example.test/suits-pvp',{method:'POST',headers:{Authorization:'Bearer '+uid},body:JSON.stringify(b)}));return {status:r.status,body:await r.json()};};
const v={build:'1.1.25',sharedEngineClient:true,timerClient:true,specialFactionsClient:true,infiltrationClient:true,forfeitClient:true,resolveProceedClient:true};
test('actual public route negotiates engine, private views, CAS, actions and forfeit',async()=>{row=null;assert.equal((await call(p1,{action:'challenge',target:p2,faction:'Mimics'})).status,409);let r=await call(p1,{...v,action:'challenge',target:p2,faction:'Mimics',ranked:false});assert.equal(r.status,200);assert.equal((await call(p2,{action:'accept',id,version:0,faction:'Crystalline'})).status,409);r=await call(p2,{...v,action:'accept',id,version:0,faction:'Crystalline',ranked:false});assert.equal(r.status,200);assert.ok(r.body.match.state.engineVersion);assert.equal(r.body.match.state.players[0].hand,undefined);assert.equal(row.state.players[0].faction,'Mimics');assert.equal(row.state.players[1].faction,'Crystalline');const side=row.state.turn,uid=side?p2:p1,view=onlineView(row.state,side),rank=view.players[side].legalRanks[0];r=await call(uid,{...v,action:'play',id,version:row.version,rank});assert.equal(r.status,200);assert.equal((await call(uid,{...v,action:'play',id,version:0,rank})).status,409);r=await call(p1,{...v,action:'forfeit',id,version:row.version});assert.equal(r.body.match.status,'finished');assert.equal(row.state.winner,1);assert.equal(row.state.endReason,'forfeit');});
test('public ranked restriction, legacy active view and all 64 shared pairings',async()=>{row=null;assert.equal((await call(p1,{...v,action:'challenge',target:p2,faction:'Crystalline',ranked:true})).status,400);for(const a of ALL_FACTIONS)for(const b of ALL_FACTIONS){const s=startOnline([a,b],{},()=>.42,1000);assert.equal(s.players[0].faction,a);assert.equal(s.players[1].faction,b);assert.ok(forfeitOnline(s,0,1001));assert.equal(s.winner,1);} const {start}=await import('./engine.mjs');row={id,p1,p2,version:2,status:'active',state:start(['Boffin','Verd'],{},()=>.42),created_at:new Date().toISOString()};const r=await call(p1,{action:'get',id});assert.equal(r.status,200);assert.equal(r.body.match.state.engineVersion,undefined);assert.equal(r.body.match.state.players[1].hand,undefined);});
test('current HTTP route respects equipped CP loadouts and private universal target authorization',async()=>{
 row=null;const modern={...v,build:'1.1.88'};
 let r=await call(p1,{...modern,action:'challenge',target:p2,faction:'Verd',ranked:false,deckId:'verd-test'});
 assert.equal(r.status,200);
 r=await call(p2,{...modern,action:'accept',id,version:0,faction:'Diamonds',ranked:false,deckId:'diamond-test'});
 assert.equal(r.status,200);
 assert.equal(row.state.cfg.universal,true);assert.deepEqual(row.state.cfg.deckAbilities,[['boomerang'],['shield-breaker']]);
 // Deterministic combat fixture after authenticating and creating the actual match.
 row.state.players[0].hand=[2,3,4,6];row.state.players[1].hand=[7,8,9,10];row.state.players[0].ability='boomerang';row.state.leader=row.state.turn=0;
 for(const [uid,rank] of [[p1,2],[p2,7],[p1,3],[p2,8],[p1,4],[p2,9]]){
  r=await call(uid,{...modern,action:'play',id,version:row.version,rank});assert.equal(r.status,200);
 }
 assert.equal(r.body.match.state.clock.stage,'universal');assert.equal(r.body.match.state.universalReaction,undefined);
 const own=await call(p1,{action:'get',id});assert.equal(own.body.match.state.universalReaction.kind,'boomerang');
 assert.equal(own.body.match.state.players[1].hand,undefined);
 const version=row.version;
 assert.equal((await call(p2,{...modern,action:'universal-choice',id,version,other:2})).status,409);assert.equal(row.version,version);
 r=await call(p1,{...modern,action:'universal-choice',id,version,other:2});assert.equal(r.status,200);
 assert.equal(r.body.match.state.clock.stage,'combat');
 const replacement=await call(p2,{action:'get',id});
 assert.deepEqual(replacement.body.match.state.players[1].legalRanks,[10]);
 const returned=replacement.body.match.state.players[1].hand.find(x=>x!==10);
 assert.equal((await call(p2,{...modern,action:'play',id,version:row.version,rank:returned})).status,409);
 assert.equal((await call(p2,{...modern,action:'play',id,version:row.version,rank:10})).status,200);
});
test('locked Crystalline is rejected on challenge and acceptance; eligibility must include four sessions',async()=>{
 row=null;progression.set(p1,{...mastered,accountXp:10000,wins:35,sessions:3,crystallineUnlocked:false});
 assert.equal((await call(p1,{...v,action:'challenge',target:p2,faction:'Crystalline'})).status,403);
 progression.delete(p1);assert.equal((await call(p1,{...v,action:'challenge',target:p2,faction:'Diamonds'})).status,200);
 progression.set(p2,{...mastered,accountXp:0,wins:0,sessions:4,crystallineUnlocked:false});
 assert.equal((await call(p2,{...v,action:'accept',id,version:0,faction:'Crystalline'})).status,403);
 assert.equal(row.status,'pending');progression.set(p2,{...mastered,accountXp:0,wins:35,sessions:4,crystallineUnlocked:true});
 assert.equal((await call(p2,{...v,action:'accept',id,version:0,faction:'Crystalline'})).status,200);
 progression.clear();
});
test.after(()=>{globalThis.fetch=original;delete globalThis.Deno;});
