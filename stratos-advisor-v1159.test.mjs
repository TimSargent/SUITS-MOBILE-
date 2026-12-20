import test from 'node:test';import assert from 'node:assert/strict';
import {recommend,tacticalAdvice,commandAdvice} from './stratos-advisor-v1159.mjs';
import {advisorFromUser,createAdvisorPreference} from './stratos-preference-v1159.mjs';
import {standardRules,canDeployRank,DRONE,DEMON,QUEEN} from './suits-core.mjs';
const own=(f,hand,played=[],ability=null)=>({faction:f,hand,played,ability,life:15,cp:6,discard:[],revealed:[]});
const foe=(f,played)=>({faction:f,played,life:15,cp:0,ability:null,handCount:3-played.length});
const ctx=(p,e)=>({own:p,enemy:e,turn:0,round:5,rounds:5,cfg:standardRules()});
test('legal faction lines, no hidden cards and no mutation',()=>{const p=own('Verd',[5,7,10],[3]),e=foe('Diamonds',[4,5,6]);Object.defineProperty(e,'hand',{get(){throw Error('hidden hand read')}});Object.defineProperty(e,'deck',{get(){throw Error('hidden deck read')}});const before=JSON.stringify(p),r=recommend(ctx(p,e));assert.ok(canDeployRank(p,r.rank));assert.equal(JSON.stringify(p),before);assert.ok(r.sequence[0]<r.sequence[1]);});
test('warp chooses low-score cards on a completed enemy field',()=>{const p=own('Diamonds',[2,14],[5,6],'warp-world'),r=recommend(ctx(p,foe('Boffin',[10,9,8])));assert.equal(r.rank,2);assert.match(tacticalAdvice(ctx(p,foe('Boffin',[10,9,8]))),/Warp World/)});
test('Afton straight, legal swarm and countermeasure context',()=>{const p=own('Afton Down',[8,9,2],[7]);assert.match(tacticalAdvice(ctx(p,foe('Verd',[5,6,7]))),/straight/i);const alien=own('Alien Collective',[DRONE,DEMON,QUEEN],[DRONE],'swarm-ascendancy');assert.notEqual(recommend(ctx(alien,foe('Boffin',[8,7,6]))).rank,DEMON)});
test('command advice cannot recommend locked or unaffordable option',()=>{const p=own('Boffin',[2,5,7]);p.cp=3;assert.match(commandAdvice({own:p,enemy:foe('Verd',[]),options:[{id:'advanced',name:'Advanced Recon',cost:8},{id:'shield',name:'Shield',cost:1,reason:'locked'}]}),/Save CP/)});
test('account preference default, persisted off, toggle and rollback on failure',async()=>{assert.equal(advisorFromUser({}),true);assert.equal(advisorFromUser({user_metadata:{suits_stratos_advisor:false}}),false);let saved=false,fail=false;const p=createAdvisorPreference({user:async()=>({user_metadata:{suits_stratos_advisor:saved}}),setAdvisorPreference:async v=>{if(fail)throw Error('offline');saved=v}});await p.load();assert.equal(p.enabled,false);await p.toggle();assert.equal(saved,true);fail=true;await p.toggle();assert.equal(p.enabled,true)});
test('Boomerang replacement honours exact server legal ranks in every proposed play',()=>{
 const queen=-1032392; // tagged rank 12, Afton Down origin
 const p={...own('Afton Down',[2,6,queen],[7,13]),legalRanks:[2,6]};
 const e=foe('Verd',[4,9,13]);
 assert.equal(recommend(ctx(p,e)).rank,6);
 assert.doesNotMatch(tacticalAdvice(ctx(p,e)),/Play Q/);
 assert.equal(recommend(ctx({...p,legalRanks:[]},e)),null);
 const multi={...p,played:[7],hand:[2,6,queen,14],legalRanks:[2,6,14]};
 assert.ok(recommend(ctx(multi,e)).sequence.every(r=>multi.legalRanks.includes(r)));
});
test('last-round command advice uses eligible equipped CP abilities only',()=>{
 const p={...own('Afton Down',[2,5,7]),life:9,cp:20};
 assert.match(commandAdvice({own:p,enemy:foe('Verd',[]),options:[{id:'restore',name:'Restore',cost:10,owned:false},{id:'regen',name:'Regeneration',cost:2,owned:true}],round:5}),/Regeneration/);
 assert.match(commandAdvice({own:p,enemy:foe('Verd',[]),options:[{id:'regen',name:'Regeneration',cost:2,owned:false}],round:5}),/Save CP/);
});
