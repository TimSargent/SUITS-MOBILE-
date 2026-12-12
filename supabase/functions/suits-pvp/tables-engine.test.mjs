import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startTableMatch,applyTableAction,advanceTableClock,tableMatchView,TABLE_TIMERS} from './tables-engine.mjs';
const factions=['Diamonds','Verd','Afton Down','Boffin'];
const seeded=(seed=91)=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const seats=n=>Array.from({length:n},(_,i)=>({id:'p'+i,faction:factions[i%4]}));
const start=(n=5,seed=91,startingHp=15)=>startTableMatch(seats(n),{now:1000,rng:seeded(seed),startingHp});
const act=(s,id,action)=>applyTableAction(s,id,{...action,version:s.version},s.updatedAt+1);
const lockAll=s=>{for(const id of s.active){const target=s.active.find(x=>x!==id);s=act(s,id,{type:'target',target})}return s};
const playAll=s=>{while(s.phase==='combat'){const p=s.players.find(p=>p.id===s.turn);s=act(s,p.id,{type:'play',rank:p.hand[0]})}return s};
const tick=s=>advanceTableClock(s,s.deadline,seeded(17));
function assertDecks(s){for(const p of s.players){const ranks=[...p.hand,...p.deck,...p.played,...p.spent];assert.equal(ranks.length,13);assert.equal(new Set(ranks).size,13);assert.ok(ranks.every(r=>r>=2&&r<=14));assert.ok(p.played.length<=3);assert.ok(p.hand.length<=5)}}
test('2–5 unique seats receive independent five-card hands',()=>{
 for(let n=2;n<=5;n++){const s=start(n);assert.equal(s.players.length,n);assert.equal(s.phase,'targeting');assert.equal(s.deadline,1000+TABLE_TIMERS.target);assert.ok(s.players.every(p=>p.hand.length===5&&p.deck.length===8&&p.life===15));assertDecks(s)}
 assert.throws(()=>startTableMatch(seats(6),{now:0,rng:seeded()}));
 assert.throws(()=>startTableMatch([{id:'x',faction:'Predator'},{id:'y',faction:'Verd'}],{now:0,rng:seeded()}));
 assert.throws(()=>startTableMatch([{id:'x',faction:'Verd'},{id:'x',faction:'Verd'}],{now:0,rng:seeded()}));
});
test('targets remain private and immutable until resolution',()=>{
 let s=start(3);const original=JSON.stringify(s);let t=act(s,'p0',{type:'target',target:'p1'});
 assert.equal(JSON.stringify(s),original);assert.equal(tableMatchView(t,'p0').ownTarget,'p1');assert.equal(tableMatchView(t,'p2').ownTarget,null);
 assert.ok(!('targets' in tableMatchView(t,'p2')));assert.throws(()=>act(t,'p0',{type:'target',target:'p2'}));
 assert.throws(()=>act(t,'p1',{type:'target',target:'p1'}));
 t=act(t,'p1',{type:'target',target:'p2'});t=act(t,'p2',{type:'target',target:'p0'});
 assert.equal(t.phase,'combat');assert.ok(!('targets' in tableMatchView(t,'p1')));
 const v=tableMatchView(t,'p1');assert.ok(v.players.every(p=>!('hand' in p)&&!('deck' in p)&&!('attackTarget' in p)));
 assert.equal(v.ownHand.length,5);
 t=playAll(t);assert.equal(t.phase,'reveal');assert.deepEqual(tableMatchView(t,'p1').targets,{p0:'p1',p1:'p2',p2:'p0'});assert.ok(tableMatchView(t,'p1').result.players.every(p=>!('hand' in p)&&!('deck' in p)));
});
test('rotating card order and three mandatory cards',()=>{
 let s=lockAll(start(4));const leader=s.leader;const i=s.players.findIndex(p=>p.id===leader);
 for(let j=0;j<12;j++){const p=s.players[(i+j)%4];assert.equal(s.turn,p.id);s=act(s,p.id,{type:'play',rank:p.hand[0]});}
 assert.equal(s.phase,'reveal');assert.ok(s.players.every(p=>p.played.length===3));
 assert.ok(s.players.every(p=>p.life>=5));s=tick(s);assert.equal(s.round,2);assert.equal(s.leader,s.players[(i+1)%4].id);assert.ok(s.players.every(p=>p.hand.length===5&&p.spent.length===3));
 assert.ok(!('targets' in tableMatchView(s,'p0')));assertDecks(s);
});
test('invalid, stale, late and out-of-turn actions cannot mutate state',()=>{
 let s=lockAll(start(3));const snapshot=JSON.stringify(s);const wrong=s.active.find(x=>x!==s.turn);
 assert.throws(()=>act(s,wrong,{type:'play',rank:2}));
 assert.throws(()=>act(s,s.turn,{type:'play',rank:99}));
 assert.throws(()=>applyTableAction(s,s.turn,{type:'play',rank:2,version:s.version-1},s.updatedAt+1));
 assert.throws(()=>applyTableAction(s,s.turn,{type:'play',rank:2,version:s.version},s.deadline));
 assert.throws(()=>act(s,'outsider',{type:'play',rank:2}));assert.throws(()=>tableMatchView(s,'outsider'));
 assert.equal(JSON.stringify(s),snapshot);
});
test('clock handles missing players and advances reveal without client acknowledgement',()=>{
 let s=start(5);s=act(s,'p0',{type:'target',target:'p1'});assert.equal(advanceTableClock(s,s.deadline-1,seeded()),s);
 s=tick(s);assert.equal(s.phase,'combat');assert.equal(s.targets.p0,'p1');assert.ok(s.active.every(id=>s.targets[id]!==id&&s.active.includes(s.targets[id])));
 for(let i=0;i<15;i++)s=tick(s);assert.equal(s.phase,'reveal');assert.equal(s.history.length,1);
 s=tick(s);assert.equal(s.round,2);assert.equal(s.phase,'targeting');assertDecks(s);
});
test('eliminated players remain spectators and cannot deploy or target',()=>{
 let s=start(3);s.players[1].eliminated=true;s.players[1].life=0;s.players[1].eliminationReason='hp';s.active=['p0','p2'];s.leader='p0';
 assert.throws(()=>act(s,'p1',{type:'target',target:'p0'}));assert.throws(()=>act(s,'p0',{type:'target',target:'p1'}));assert.deepEqual(tableMatchView(s,'p1').ownHand,[]);
 s=lockAll(s);assert.equal(s.turn,'p0');s=act(s,'p0',{type:'play',rank:s.players[0].hand[0]});assert.equal(s.turn,'p2');s=playAll(s);assert.equal(s.players[1].life,0);assert.equal(s.phase,'reveal');
});
test('10,000 complete matches: privacy, finite decks, opening protection and termination',()=>{
 for(let n=2;n<=5;n++)for(let seed=1;seed<=2500;seed++){
  let s=start(n,seed,1+seed%100);let steps=0;
  while(s.phase!=='finished'){
   assert.ok(++steps<=100);assertDecks(s);
   const before=s.version;
   if(s.phase==='targeting'){
    for(const id of s.active){const candidates=s.active.filter(x=>x!==id);s=act(s,id,{type:'target',target:candidates[(seed+s.round)%candidates.length]})}
   }else if(s.phase==='combat'){
    const p=s.players.find(x=>x.id===s.turn);s=act(s,p.id,{type:'play',rank:p.hand[(seed+s.version)%p.hand.length]});
   }else {
    if(s.round===1)assert.ok(s.players.every(p=>p.life>=s.startingHp-Math.floor(s.startingHp*2/3)));
    s=tick(s);
   }
   assert.ok(s.version>before);assert.ok(s.round<=4);
  }
  assertDecks(s);assert.ok(s.draw?s.winner===null:s.players.some(p=>p.id===s.winner));assert.equal(s.deadline,null);
  assert.equal(s.history.length,s.round);assert.ok(s.history.every(x=>x.players.every(p=>!('hand' in p)&&!('deck' in p))));
 }
});
