import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startTableMatch,applyTableAction,advanceTableClock,tableMatchView,rebaseTableAction,TABLE_TIMERS} from './tables-engine.mjs';
const ids=['a','b','c','d','e'];
const seeded=(seed=1)=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const make=(targets,opts={})=>{
 const s=startTableMatch(Object.keys(targets).map((id,i)=>({id,faction:['Diamonds','Verd','Boffin','Afton Down','Alien Collective'][i%4]})),{startingHp:100,now:1000,rng:seeded(5),arsenal:true,careerFlow:true,specialized:true,universal:true,parallelCombat:true,...opts});
 let t=s;
 for(const [id,target] of Object.entries(targets))t=applyTableAction(t,id,{type:'target',target,version:t.version},t.updatedAt+1);
 return t;
};
const group=(s,id)=>s.combatGroups.find(g=>g.ids.includes(id));
const req=(s,id)=>({type:'play',rank:tableMatchView(s,id).ownLegal[0],round:s.round,phase:s.phase,version:s.version,turnToken:tableMatchView(s,id).turnToken,requestId:'req-'+id+'-'+s.version});
const play=(s,id)=>applyTableAction(s,id,req(s,id),s.updatedAt+1);
test('mutual pairs alternate in parallel and settle exactly once',()=>{
 let s=make({a:'b',b:'a',c:'d',d:'c'});
 assert.equal(s.combatGroups.length,2);
 const g=group(s,'a'),h=group(s,'c'),lead=g.turn,other=h.turn;
 assert.notEqual(lead,other);
 assert.equal(tableMatchView(s,lead).turn,lead);assert.equal(tableMatchView(s,other).turn,other);
 const first=req(s,lead),second=req(s,other);
 s=applyTableAction(s,lead,first,s.updatedAt+1);
 const rebased=rebaseTableAction(s,other,second);assert.ok(rebased);
 s=applyTableAction(s,other,rebased,s.updatedAt+1);
 assert.equal(rebaseTableAction(s,lead,first),null);
 // Cycle the same pair through its next turn; the old request must still be rejected.
 s=play(s,group(s,'a').turn);
 assert.equal(group(s,'a').turn,lead);assert.equal(rebaseTableAction(s,lead,first),null);
 while(group(s,'a').turn)s=play(s,group(s,'a').turn);
 assert.equal(s.phase,'combat');
 for(const id of ['a','b']){const v=tableMatchView(s,id);assert.equal(v.engagementReady,true);assert.equal(v.turn,null);assert.equal(v.deadline,null);assert.equal(v.ownSpecial,null)}
 assert.ok(group(s,'c').turn);
 while(s.phase==='combat')s=play(s,group(s,'c').turn);
 assert.equal(s.phase,'reveal');assert.equal(s.history.length,1);assert.equal(s.result.attacks.length<=4,true);
 assert.ok(s.players.every(p=>p.played.length===3));
});
test('common defender and chained targets are coordinated exactly once; separate pair remains independent',()=>{
 let s=make({a:'b',b:'a',c:'b',d:'e',e:'d'});
 assert.equal(s.combatGroups.length,2);
 assert.deepEqual(new Set(group(s,'a').ids),new Set(['a','b','c']));
 let count=0;
 while(group(s,'a').turn){const turn=group(s,'a').turn;for(const id of ['a','b','c'].filter(x=>x!==turn))assert.throws(()=>play(s,id));s=play(s,turn);count++}
 assert.equal(count,9);assert.equal(group(s,'d').ids.length,2);
});
test('each group owns a clock; unrelated actions cannot extend it; timed-out turn cannot replay',()=>{
 let s=make({a:'b',b:'a',c:'d',d:'c'}),a=group(s,'a'),b=group(s,'c');
 const first=a.turn,before=a.deadline,late=req(s,first);
 s=applyTableAction(s,b.turn,req(s,b.turn),s.updatedAt+1000);
 assert.equal(group(s,'a').deadline,before);assert.equal(s.deadline,before);
 assert.equal(advanceTableClock(s,before-1,seeded()),s);
 s=advanceTableClock(s,before,seeded());
 assert.equal(s.players.find(p=>p.id===first).played.length,1);
 assert.equal(rebaseTableAction(s,first,late),null);
 assert.equal(group(s,'c').deadline,b.deadline+1000);
 assert.equal(group(s,'a').deadline,before+TABLE_TIMERS.card);
});
test('privacy: no target graph, group membership, other hand, or other tokens in projections',()=>{
 const s=make({a:'b',b:'a',c:'d',d:'c'});
 for(const id of ['a','b','c','d']){
  const v=tableMatchView(s,id);
  assert.ok(!('targets' in v)&&!('combatGroups' in v));
  assert.ok(v.players.every(p=>!('hand'in p)&&!('deck'in p)&&!('target'in p)&&!('turnToken'in p)));
  assert.equal(v.turnToken!==null,v.turn===id);
 }
});
test('full match progress with parallel scheduling, timeouts and group rebuilds',()=>{
 for(let seed=1;seed<=100;seed++){
  const rng=seeded(seed),roster=ids.slice(0,2+seed%4).map((id,i)=>({id,faction:['Diamonds','Verd','Boffin','Afton Down'][i%4]}));
  let s=startTableMatch(roster,{now:0,rng,arsenal:true,careerFlow:true,specialized:true,universal:true,parallelCombat:true});
  let steps=0;
  while(s.phase!=='finished'){
   assert.ok(++steps<150);
   if(s.phase==='combat'&&seed%2){const g=s.combatGroups.filter(g=>g.turn)[Math.floor(rng()*s.combatGroups.filter(g=>g.turn).length)];s=play(s,g.turn)}
   else s=advanceTableClock(s,s.deadline,rng);
  }
  assert.ok(s.round<=4);assert.ok(s.players.every(p=>p.hand.length+p.deck.length+p.spent.length+(p.removed?.length??0)+p.played.length===13));
 }
});
