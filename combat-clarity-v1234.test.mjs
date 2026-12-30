import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicClaritySide,duelClarityModel,tablesClarityModel,factionRule,contributingSlots,revealCombatClarity} from './combat-clarity-v1234.mjs';
import {ALL_FACTIONS,standardRules,breakdown,start,play,beginCommand,next,ready,botCard,botPrepare,botRecon,botUniversal,botReaction,botSabotageSlot,chooseSabotageDiscard} from './suits-core.mjs';
import {startOnline,onlineView} from './supabase/functions/suits-pvp/pvp-core-adapter-v1115.mjs';
import {startTableMatch,tableMatchView,advanceTableClock} from './supabase/functions/suits-pvp/tables-engine.mjs';
const cfg=standardRules(),p=(f,played,extra={})=>({faction:f,played,...extra});
test('approved Afton Down scenario: 18+7 beats 24 by one; no CP inferred',()=>{
 const state={round:3,cfg,players:[p('Boffin',[6,8,10]),p('Afton Down',[5,6,7])]};
 let v=duelClarityModel(state,{scope:'test'});
 assert.deepEqual(v.sides.map(x=>[x.base,x.points,x.total]),[[24,0,24],[18,7,25]]);
 assert.deepEqual(v.sides[1].slots,[0,1,2]);
 assert.equal(v.sides[0].slots.length,0);
 const details=state.players.map((x,i)=>breakdown(x,state.players[1-i],cfg));const r={scores:[24,25],details,damage:[1,0]};
 v=duelClarityModel(state,{scope:'test',result:r,actualDamage:[1,0]});
 assert.equal(v.sides[0].damage,1);assert.equal(v.sides[1].other,0);assert.ok(v.resolved);
});
test('all public passive points agree with the unchanged scoring engine; no hidden CP contribution',()=>{
 const examples={'Diamonds':[2,8,10],'Verd':[3,5,7],'Boffin':[9,6,2],'Afton Down':[7,5,6],'Alien Collective':[106,106,103],'Predator':[212,213],'Mimics':[304,308,310],'Crystalline':[471,482,500]};
 for(const f of ALL_FACTIONS){
  const own=p(f,examples[f],{lossStreak:2,alienTier:'invasion',biomass:3,ability:'elite',fieldValues:undefined}),enemy=p('Diamonds',[7,9,11]);
  const expected=breakdown(own,enemy,cfg),got=publicClaritySide(own,enemy,{cfg});
  assert.equal(got.base,expected.base,f);assert.equal(got.points,expected.faction,f);assert.equal(got.total,expected.base+expected.faction,f);assert.ok(factionRule(f,cfg).length>12);
  const final=publicClaritySide(own,enemy,{cfg,detail:expected,score:expected.total});
  assert.equal(final.total,expected.total);assert.equal(final.other,expected.total-expected.base-expected.faction);
 }
});
test('exact qualifying slots include adjacent pairs, completed straights, only the opening Diamond',()=>{
 assert.deepEqual(contributingSlots('Verd',[3,8,7],[5],1,cfg),[0,1]);
 assert.deepEqual(contributingSlots('Boffin',[8,7,9],[5],1,cfg),[0,1]);
 assert.deepEqual(contributingSlots('Diamonds',[3,8,7],[5],3,cfg),[0]);
 assert.deepEqual(contributingSlots('Afton Down',[7,9,6,5],[5],7,cfg),[0,2,3]);
 assert.deepEqual(contributingSlots('Afton Down',[7,9,6,5],[5],0,cfg),[]);
});
test('growth and mimic changes are identified but not added twice',()=>{
 const crystal=publicClaritySide(p('Crystalline',[472,480]),null,{cfg});assert.equal(crystal.base,19);assert.equal(crystal.total,19);assert.deepEqual(crystal.slots,[0]);
 const mimic=publicClaritySide(p('Mimics',[304,308],{fieldValues:[10,8]}),null,{cfg,mode:'online'});assert.equal(mimic.total,18);assert.deepEqual(mimic.slots,[0]);
});
test('Warfare public projection reports only earned faction score before resolution, not purchased effects',()=>{
 const s=startOnline(['Afton Down','Diamonds'],{aftonExpanded:true},()=>.42,1000);
 s.players[0].played=[5,6,7];s.players[1].played=[8,9];s.players[0].ability='harmony';
 const before=structuredClone(s),view=onlineView(s,1);
 assert.deepEqual(s,before);
 assert.equal(view.players[0].clarityBonus,7);assert.equal(view.players[0].ability,undefined);assert.equal(view.players[0].hand,undefined);
 const publicModel=duelClarityModel(view,{viewer:1,online:true,scope:'warfare'});
 assert.equal(publicModel.sides[0].total,25);assert.equal(publicModel.sides[0].other,null);
});
test('Tables enemy Diamonds target-dependent bonus never leaks before declassification; public independent bonuses work',()=>{
 const s=startTableMatch([{id:'a',faction:'Diamonds'},{id:'b',faction:'Diamonds'},{id:'c',faction:'Verd'}],{now:1000,rng:()=>.42,arsenal:true,careerFlow:true});
 s.players[0].played=[3];s.players[1].played=[7];s.players[2].played=[4,5];s.targets={a:'b',b:'a',c:'a'};
 const before=structuredClone(s),view=tableMatchView(s,'a');
 assert.deepEqual(s,before);assert.equal(view.players[0].clarityBonus,3);assert.equal(view.players[1].clarityBonus,null);assert.equal(view.players[2].clarityBonus,1);assert.ok(!('targets'in view));
 const model=tablesClarityModel(view,'a','table');assert.equal(model.sides[1].points,null);assert.equal(model.sides[2].points,1);
});
test('Tables resolution exposes authoritative breakdown for each participant, no fictional duel in FFA',()=>{
 for(let n=2;n<=5;n++){
  let s=startTableMatch(Array.from({length:n},(_,i)=>({id:'p'+i,faction:['Diamonds','Verd','Afton Down','Boffin','Alien Collective'][i]})),{now:1000,rng:()=>.42,arsenal:true,specialized:true,careerFlow:true,aftonExpanded:true});
  for(let i=0;i<100&&s.phase!=='reveal';i++)s=advanceTableClock(s,s.deadline,()=>.42);
  assert.equal(s.phase,'reveal');
  const view=tableMatchView(s,'p0'),m=tablesClarityModel(view,'p0','t');
  for(const [id,d] of Object.entries(view.result.scoreDetails))assert.equal(d.base+d.faction+d.upgrade,view.result.scores[id]);
  for(const v of m.sides)assert.equal(v.total,view.result.scores[v.id]);
  if(n>2)assert.equal(m.opponent,null);
 }
});
test('legacy online projection safely avoids guessing extended straight or evolution',()=>{
 assert.deepEqual(duelClarityModel({round:3,cfg,players:[p('Boffin',[6,8,10]),p('Afton Down',[5,6,7])]},{online:true,scope:'legacy'}).sides.map(x=>[x.base,x.total]),[[24,24],[18,25]]);
 assert.equal(publicClaritySide(p('Afton Down',[5,6,7,8]),p('Verd',[]),{mode:'online',cfg:{aftonStraight:true}}).points,null);
 assert.equal(publicClaritySide(p('Alien Collective',[106,106],{alienTier:'invasion'}),null,{mode:'online'}).points,null);
});
test('all clarity surfaces share the 1600ms two-pulse gray-to-faction animation and support compact receipts and reduced motion',()=>{
 const calls=[];
 const node=height=>({getBoundingClientRect:()=>({height}),getAnimations:()=>[],animate:(frames,opts)=>calls.push({frames,opts})});
 const ribbon=node(37),receipt=node(25),text=node(12);
 assert.equal(revealCombatClarity(ribbon,[text]),true);assert.equal(revealCombatClarity(receipt,[text]),true);
 assert.equal(calls.length,4);
 for(const i of [0,2]){
  assert.equal(calls[i].opts.duration,1600);
  const frames=calls[i].frames;
  assert.deepEqual(frames.map(f=>f.offset),[0,.04,.145,.175,.285,.335,.44,.47,.58,.62,.72,.7875,1]);
  assert.equal(calls[i].opts.easing,'linear');
  assert.equal(frames[2].background,frames[3].background);assert.equal(frames[6].background,frames[7].background);
  assert.equal(frames[2].background,frames[6].background);assert.notEqual(frames[2].background,frames[4].background);
  for(const [start,end] of [[1,2],[3,4],[5,6],[7,8],[9,10]]){
   assert.ok((frames[end].offset-frames[start].offset)*1600>=159,'fade must take at least about 160ms');
   assert.equal(frames[start].easing,'cubic-bezier(0.42,0,0.58,1)');
  }
  assert.ok((frames[5].offset-frames[4].offset)*1600>=79,'distinct dark beat');
  assert.ok((frames[11].offset-frames[10].offset)*1600>=107,'faction-color pause');
  assert.equal(frames[0].borderColor,'#555861');assert.equal(frames[2].borderColor,'#9396a0');
  assert.ok(frames.slice(0,-1).every(f=>f.clipPath===frames[0].clipPath));
  assert.equal(calls[i].frames[0].background,'#393b41');
  assert.equal(calls[i].frames[10].background,'var(--clarity-color)');
  assert.equal(calls[i+1].frames[0].opacity,0);assert.equal(calls[i+1].frames.at(-1).opacity,1);
 }
 assert.match(calls[0].frames[0].clipPath,/34px/);assert.match(calls[2].frames[0].clipPath,/25px/);
 assert.equal(revealCombatClarity(receipt,[text],()=>false),false);assert.equal(calls.length,4);
});
test('all active game-mode integrations use shared UI and animation; core scoring/timing source untouched',()=>{
 for(const f of ['accounts-v070.html','multiplayer-v100.html','tables-battlefield.mjs']){
  const s=readFileSync(new URL(f,import.meta.url),'utf8');assert.match(s,/syncCombatClarity/);assert.match(s,/combat-clarity-v1234\.mjs/);
 }
 const s=readFileSync(new URL('accounts-v070.html',import.meta.url),'utf8');assert.match(s,/scope:'basic-training-'\+epoch/);
 const css=readFileSync(new URL('combat-clarity-v1234.css',import.meta.url),'utf8');assert.match(css,/prefers-reduced-motion/);assert.match(css,/outline-offset:-2px/);
 const module=readFileSync(new URL('combat-clarity-v1234.mjs',import.meta.url),'utf8');assert.doesNotMatch(module,/setTimeout|setInterval|requestAnimationFrame/);assert.match(module,/duration:1600/);
});

test('debrief opens once after visible impacts, can reopen on demand, and expires at the next engagement',async()=>{
 const {syncCombatClarity,mountClarityResolveControls,clearCombatClarity}=await import('./combat-clarity-v1234.mjs');
 for(const mode of ['career','competitive','ranked-warfare','social-warfare','tables-duel','tables-ffa','tables-spectator']){
  let complete;const finished=new Promise(resolve=>{complete=resolve});
  const root={classList:{toggle(){},remove(){},contains:()=>false},querySelector:()=>null,querySelectorAll:q=>q==='.table-damage-impact'?[{getAnimations:()=>[{finished}]}]:[]};
  const attrs=new Map(),fallback={isConnected:true,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
  const model={scope:mode+':1',resolved:true,sides:[]};let opened=0;
  const paint=()=>syncCombatClarity(root,model,{seat:()=>null});
  const mount=()=>mountClarityResolveControls(root,{details:()=>opened++,fallback});
  paint();assert.equal(mount(),true);assert.equal(opened,0);assert.equal(attrs.get('role'),'button');
  paint();mount();assert.equal(opened,0);
  complete();await new Promise(queueMicrotask);await new Promise(queueMicrotask);assert.equal(opened,1);
  paint();mount();await new Promise(queueMicrotask);assert.equal(opened,1);
  fallback.onkeydown({key:'Enter',preventDefault(){}});assert.equal(opened,2);
  fallback.onclick();assert.equal(opened,3);
  syncCombatClarity(root,{...model,scope:mode+':2',resolved:false},{seat:()=>null});assert.equal(fallback.onclick,null);
  clearCombatClarity(root);
 }
});
