import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolveTableRound as resolve,lockTableTarget,tableTargetView,denseFogCap} from './tables-rules.mjs';
const score=(p)=>p.score;
const resolveTableRound=(players,score,required)=>resolve(players,score,required,{round:2,startingHp:20});
const p=(id,attackTarget,score,life=20,cardsLeft=10)=>({id,attackTarget,score,life,cardsLeft,played:[2,3,4]});
test("stacking",()=>assert.ok((()=>{const x=resolveTableRound([p("a","b",27),p("b","c",22),p("c","b",25)],score);return x.damage.b===8&&x.players[1].life===12})()));
test("simultaneous",()=>assert.ok((()=>{const x=resolveTableRound([p("a","b",30,2),p("b","c",25,4),p("c","a",35,10)],score);return x.players[0].eliminated&&x.players[1].eliminated&&x.winner==="c"&&x.attacks[0].damage===5})()));
test("exhaustion",()=>assert.ok((()=>{const x=resolveTableRound([p("a","b",20,20,1),p("b","a",18,20,1)],score);return x.finished&&x.winner==="a"})()));
test("tie",()=>assert.ok((()=>{const x=resolveTableRound([p("a","b",20,20,1),p("b","a",20,20,1)],score);return x.draw})()));
test("target privacy",()=>assert.ok((()=>{let x=lockTableTarget({phase:"targeting",active:["a","b"],targets:{}},"a","b");return !Object.hasOwn(tableTargetView(x,"b"),"targets")&&tableTargetView(x,"b").ownTarget===null})()));
test("target immutable",()=>assert.ok((()=>{let x=lockTableTarget({phase:"targeting",active:["a","b"],targets:{}},"a","b");try{lockTableTarget(x,"a","b");return false}catch{return true}})()));
test("mandatory cards",()=>assert.ok((()=>{try{resolveTableRound([{...p("a","b",20),played:[2]},p("b","a",18)],score);return false}catch{return true}})()));

test('Dense Fog caps combined attacks, not individual attacks',()=>{
 const ps=[p('a','b',27,15),p('b','a',12,15),p('c','b',30,15),p('d','b',25,15),p('e','b',28,15)];
 const x=resolve(ps,score,undefined,{round:1,startingHp:15});
 assert.equal(x.rawDamage.b,62);assert.equal(x.damage.b,10);assert.equal(x.players[1].life,5);assert.equal(x.fog.absorbed.b,52);assert.equal(x.players[1].eliminated,false);
 const y=resolve(ps,score,undefined,{round:2,startingHp:15});assert.equal(y.damage.b,62);assert.equal(y.players[1].eliminated,true);assert.equal(y.fog.active,false);
});
test('Dense Fog rounding and configuration',()=>{
 assert.equal(denseFogCap(1,15),10);assert.equal(denseFogCap(1,30),20);assert.equal(denseFogCap(1,14),9);assert.equal(denseFogCap(1,1),0);assert.equal(denseFogCap(2,15),null);
 assert.equal(denseFogCap(1,15,{numerator:1,denominator:2}),7);
 assert.throws(()=>denseFogCap(1,15,{numerator:1,denominator:1}));
});
test('Round context is mandatory',()=>assert.throws(()=>resolve([p('a','b',25),p('b','a',10)],score)));
test('Dense Fog does not prevent deck exhaustion',()=>{
 const x=resolve([p('a','b',27,15,1),p('b','a',10,15,10)],score,undefined,{round:1,startingHp:15});
 assert.equal(x.players[0].eliminationReason,'cards');assert.equal(x.winner,'b');
});
test('Dense Fog leaves low damage unchanged',()=>{
 const x=resolve([p('a','b',22,15),p('b','a',20,15)],score,undefined,{round:1,startingHp:15});
 assert.equal(x.damage.b,2);assert.equal(x.fog.absorbed.b,0);
});
test('Dense Fog never removes HP below one during round one',()=>{
 let seed=812;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let n=2;n<=5;n++)for(let i=0;i<2500;i++){
  const hp=1+Math.floor(random()*100);
  const ps=Array.from({length:n},(_,j)=>p(String(j),String((j+1+Math.floor(random()*(n-1)))%n),Math.floor(random()*40),hp));
  const x=resolve(ps,score,undefined,{round:1,startingHp:hp});
  assert.ok(x.players.every(q=>q.life>=hp-Math.floor(hp*2/3)&&!q.eliminated));
 }
});
