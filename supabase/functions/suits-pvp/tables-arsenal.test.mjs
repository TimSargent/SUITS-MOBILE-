import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startTableMatch,applyTableAction,advanceTableClock,tableMatchView} from './tables-engine.mjs';
const factions=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
test('six-faction Tables: 1000 matches, command timeout, private targets and finite decks',()=>{
 for(let n=2;n<=5;n++)for(let seed=1;seed<=250;seed++){
  let x=seed;const rng=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
  let s=startTableMatch(Array.from({length:n},(_,i)=>({id:'p'+i,faction:factions[(i+seed)%6]})),{now:1000,rng,arsenal:true,startingHp:15});
  let steps=0;
  while(s.phase!=='finished'){
   assert.ok(++steps<160);
   for(const p of s.players){assert.equal(p.hand.length+p.deck.length+p.played.length+p.spent.length,13);assert.ok(p.cp>=0);if(p.faction==='Crystalline')assert.equal(p.cp,0)}
   const before=s,act=(id,a)=>applyTableAction(s,id,{...a,version:s.version},s.updatedAt+1);
   if(s.phase==='command'){
    const id=s.active.find(id=>!s.commands[id]),v=tableMatchView(s,id),options=v.ownAbilities.filter(a=>a.available),a=options[Math.floor(rng()*options.length)],p=s.players.find(p=>p.id===id);
    if(seed%7===0)s=advanceTableClock(s,s.deadline,rng);else s=act(id,{type:'command',ability:a?.id??null,rank:p.hand[0]});
   }else if(s.phase==='targeting'){
    const id=s.active.find(id=>!Object.hasOwn(s.targets,id));s=act(id,{type:'target',target:s.active.find(p=>p!==id)});
   }else if(s.phase==='combat'){
    const p=s.players.find(p=>p.id===s.turn),v=tableMatchView(s,p.id);assert.ok(v.ownLegal.length>0);s=act(p.id,{type:'play',rank:v.ownLegal[Math.floor(rng()*v.ownLegal.length)]});
   }else s=advanceTableClock(s,s.deadline,rng);
   assert.equal(s.version,before.version+1);
   const v=tableMatchView(s,s.players[0].id);assert.ok(v.players.every(p=>!('hand'in p)&&!('deck'in p)));if(!['reveal','finished'].includes(s.phase))assert.ok(!('targets'in v));
  }
 }
});
