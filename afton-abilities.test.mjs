import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as solo from './engine-v1072.mjs';
import * as pvp from './supabase/functions/suits-pvp/engine.mjs';
import {priorUnlock} from './afton-abilities-v1072.mjs';
const A='Afton Down',seed=()=>.1;
function shop(engine,{enemy='Boffin',hand=[3,7,10,12],deck=[14],cfg={}}={}){
 const s=engine.start([A,enemy],{life:30,aftonAbilities:true,infiltration:true,...cfg},seed);
 s.phase='shop';s.round=2;s.players[0].cp=15;s.players[1].cp=15;
 s.players[0].hand=[2,5,8,9,11];s.players[1].hand=[...hand];s.players[1].deck=[...deck];
 return s;
}
for(const [mode,engine] of [['solo',solo],['PvP',pvp]]){
 test(mode+': replacements respect their faction and exact prices',()=>{
  const s=shop(engine);
  const items=engine.shopFor(A,s.cfg);
  assert.deepEqual(items.filter(x=>[4,15].includes(x.cost)).map(x=>[x.id,x.cost]),[['countermeasure',4],['assassin',15]]);
  assert.equal(engine.buy(s,1,'assassin'),false);
  assert.equal(engine.buy(s,0,'resource'),false);
  assert.equal(engine.buy(s,0,'ascend'),false);
  s.players[0].cp=14;
  assert.equal(engine.buy(s,0,'assassin'),false);
  assert.equal(engine.buy(s,0,'countermeasure'),true);
  assert.equal(s.players[0].cp,10);
 });
 test(mode+': Assassin removes the newly drawn Ace permanently with no replacement',()=>{
  const s=shop(engine);
  assert.ok(engine.buy(s,0,'assassin'));
  assert.equal(s.players[0].cp,0);
  assert.ok(engine.next(s,seed));
  const foe=s.players[1];
  assert.deepEqual(foe.hand,[3,7,10,12]);
  assert.deepEqual(foe.removed,[14]);
  assert.deepEqual(s.aftonEvents,[{type:'assassin',side:0,rank:14}]);
  engine.draw(foe,10,seed);
  assert.equal(foe.hand.includes(14),false);
 });
 test(mode+': Countermeasure keeps the Overclocked card value and cancels only its boost',()=>{
  const s=shop(engine), foe=s.players[1];
  assert.ok(engine.buy(s,0,'countermeasure'));
  assert.ok(engine.buy(s,1,'overclock'));
  assert.ok(engine.next(s,seed));
  assert.ok(engine.prepare(s,1,14));
  assert.ok(engine.ready(s,seed));
  const plan=[[11,9,8],[12,14,10]];
  const hit=[];
  while(s.phase==='play'){
   const i=s.turn, rank=plan[i].shift();
   assert.ok(engine.play(s,i,rank,seed));
   if(i===1)hit.push(s.aftonEvents?.[0]?.rank);
  }
  assert.deepEqual(hit,[undefined,14,14]);
  assert.equal(s.result.details[1].base,31);
  assert.equal(s.result.details[1].upgrade,0);
  assert.equal(s.result.aftonEvents.length,1);
  assert.equal(foe.target,null);
 });
 test(mode+': a short hand still resolves after the other player plays all three',()=>{
  const s=shop(engine,{hand:[4,7,9],deck:[]});
  assert.ok(engine.buy(s,0,'assassin'));assert.ok(engine.next(s,seed));assert.ok(engine.ready(s,seed));
  const plan=[[11,9,8],[7,4]];
  while(s.phase==='play'){
   const rank=plan[s.turn].shift();
   assert.ok(engine.play(s,s.turn,rank,seed));
  }
  assert.deepEqual(s.result.cards,[[11,9,8],[7,4]]);
 });
}
test('The Queen extra play is stopped without losing base points',()=>{
 const s=shop(solo,{enemy:solo.ALIEN,hand:[solo.QUEEN,solo.DRONE,solo.DRONE,solo.DRONE,solo.DEMON]});
 assert.ok(solo.buy(s,0,'countermeasure'));assert.ok(solo.next(s,seed));assert.ok(solo.ready(s,seed));
 const plan=[[11,9,8],[solo.QUEEN,solo.DRONE,solo.DRONE,solo.DRONE]];
 while(s.phase==='play')assert.ok(solo.play(s,s.turn,plan[s.turn].shift(),seed));
 assert.deepEqual(s.result.extraPlayTriggers,[[],[]]);
 assert.equal(s.result.details[1].base,15);
 assert.deepEqual(s.result.aftonEvents,[{type:'countermeasure',side:0,effect:'queen',rank:solo.QUEEN}]);
 assert.equal(s.players[1].deck.length,1);
});
test('old PvP matches keep the original shop and unlock aliases carry prior purchases',()=>{
 assert.deepEqual(pvp.shopFor(A,{}).filter(x=>[4,15].includes(x.cost)).map(x=>x.id),['resource','ascend']);
 assert.deepEqual({...priorUnlock},{countermeasure:'resource',assassin:'ascend'});
 assert.equal(readFileSync('afton-abilities-v1072.mjs','utf8'),readFileSync('supabase/functions/suits-pvp/afton-abilities-v1072.mjs','utf8'));
});

test('a cancelled swarm does not count as an activated bonus for medals',()=>{
 const s=shop(solo,{enemy:solo.ALIEN,hand:[solo.DRONE,solo.DRONE,solo.DRONE,solo.DEMON,solo.DEMON]});
 assert.ok(solo.buy(s,0,'countermeasure'));assert.ok(solo.next(s,seed));assert.ok(solo.ready(s,seed));
 const plan=[[11,9,8],[solo.DRONE,solo.DRONE,solo.DRONE]];
 while(s.phase==='play')assert.ok(solo.play(s,s.turn,plan[s.turn].shift(),seed));
 assert.deepEqual(s.result.extraPlayTriggers,[[],[]]);
 assert.equal(s.result.aftonEvents[0].effect,'drone');
});
test('Countermeasure blocks an Infiltration swap and lets the attacker deploy their 2',()=>{
 const s=shop(solo,{enemy:A,hand:[2,7,10,12,14]});
 s.round=3;s.leader=1;
 assert.ok(solo.buy(s,0,'countermeasure'));assert.ok(solo.buy(s,1,'infiltration'));
 assert.ok(solo.next(s,seed));assert.ok(solo.ready(s,seed));assert.ok(solo.play(s,0,11));
 assert.ok(solo.useInfiltration(s,1));
 assert.deepEqual(s.players.map(p=>p.played),[[11],[2]]);
 assert.equal(s.infiltrationSwap,undefined);
 assert.equal(s.aftonEvents[0].effect,'infiltration');
});
