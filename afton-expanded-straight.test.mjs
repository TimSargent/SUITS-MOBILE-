import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from './suits-core.mjs';
import {aftonStraightPoints} from './afton-straight-v1118.mjs';
import {startTableMatch,applyTableAction,tableMatchView} from './supabase/functions/suits-pvp/tables-engine.mjs';
const F=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
const ranks=n=>n===4?[2,3,4,5,13]:[2,3,4,5,6];
const rngFor=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
test('longest straight bonuses and minimum score',()=>{
 assert.equal(aftonStraightPoints([4,2,3],true),7);
 assert.equal(aftonStraightPoints([5,2,4,3],true),9);
 assert.equal(aftonStraightPoints([6,2,5,3,4],true),25);
 assert.equal(aftonStraightPoints([14,10,12,13,11],true),11);
 assert.equal(aftonStraightPoints([2,3,4,9],true),7);
 assert.equal(aftonStraightPoints([2,3,5,6,8],true),0);
 assert.equal(aftonStraightPoints([2,3,4,5,6],false),0);
});
for(const faction of F)for(const n of [4,5]){
 test('shared core '+n+'-card straight vs '+faction,()=>{
 const rng=rngFor(23),s=core.start(['Afton Down',faction],{...core.standardRules(),life:100,signatureCombos:false},rng);
 s.round=2;s.phase='prepare';s.turn=s.leader=0;const a=s.players[0];a.hand=ranks(n);a.cp=10;a.deck=Array.from({length:13},(_,i)=>i+2).filter(r=>!a.hand.includes(r));
 assert.ok(core.offensiveOptions(s,0).some(o=>o.length===n&&o.cost===(n===4?5:10)));
 assert.ok(core.activateFullOffensive(s,0,n));assert.equal(a.cp,n===4?5:0);assert.equal(core.deploymentLimit(a),n);
 if(n===4)assert.equal(core.canDeployRank(a,13),false);
 assert.ok(core.ready(s,rng));let steps=0;
 while(s.phase==='play'){assert.ok(++steps<=20);const i=s.turn,p=s.players[i],r=i===0?p.hand.find(r=>core.canDeployRank(p,r)):core.botCard(s,i);assert.ok(core.play(s,i,r,rng))}
 assert.equal(s.result.cards[0].length,n);assert.equal(s.result.scores[0],n===4?23:45);
 });
 test('Tables '+n+'-card straight vs '+faction,()=>{
 const rng=rngFor(42);let s=startTableMatch([{id:'a',faction:'Afton Down'},{id:'b',faction}],{startingHp:30,now:1000,rng,arsenal:true,careerFlow:true,specialized:true,aftonExpanded:true});
 Object.assign(s,{round:2,phase:'command',active:['a','b'],commands:{},deadline:21000,turn:null,leader:'a'});
 const a=s.players[0];a.cp=10;a.hand=ranks(n);a.deck=Array.from({length:13},(_,i)=>i+2).filter(r=>!a.hand.includes(r));
 const act=(id,b)=>s=applyTableAction(s,id,{...b,version:s.version},s.updatedAt+1);
 assert.ok(tableMatchView(s,'a').ownAbilities.some(o=>o.id==='afton-straight-'+n&&o.available));
 act('a',{type:'command',ability:'afton-straight-'+n});if(s.phase==='command')act('b',{type:'command',ability:null});
 assert.equal(s.players[0].cp,n===4?5:0);let steps=0;
 while(s.phase==='combat'){assert.ok(++steps<20);const id=s.turn;act(id,{type:'play',rank:tableMatchView(s,id).ownLegal[0]})}
 assert.equal(s.phase,'reveal');assert.equal(s.result.players[0].cards.length,n);assert.equal(s.result.scores.a,n===4?23:45);
 });
}
test('insufficient CP, non-straight hands, and legacy rules',()=>{
 const s=core.start(['Afton Down','Diamonds'],core.standardRules(),rngFor(1));s.phase='prepare';s.round=2;const a=s.players[0];
 a.hand=[2,3,4,5,6];a.cp=4;assert.deepEqual(core.offensiveOptions(s,0),[]);a.cp=5;assert.deepEqual(core.offensiveOptions(s,0).map(o=>o.length),[4]);assert.equal(core.activateFullOffensive(s,0,5),false);
 a.cp=10;a.hand=[2,4,6,8,10];assert.deepEqual(core.offensiveOptions(s,0),[]);s.cfg.aftonExpanded=false;a.hand=[2,3,4,5,6];assert.deepEqual(core.offensiveOptions(s,0),[]);
});
