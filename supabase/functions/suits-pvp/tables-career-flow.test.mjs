import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startTableMatch,applyTableAction,advanceTableClock,tableMatchView,rebaseTableAction} from './tables-engine.mjs';
const factions=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
test('career flow: 1000 matches, simultaneous decisions, auto-target final two, no stale deployments',()=>{
 for(let n=2;n<=5;n++)for(let seed=1;seed<=250;seed++){
  let x=seed;const rng=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
  let s=startTableMatch(Array.from({length:n},(_,i)=>({id:'p'+i,faction:factions[(i+seed)%6]})),{now:1000,rng,arsenal:true,careerFlow:true,startingHp:15});
  if(n===2)assert.equal(s.phase,'combat');
  let steps=0;
  while(s.phase!=='finished'){
   assert.ok(++steps<160);
   const before=s;
   if(s.players.filter(p=>!p.eliminated).length===2)assert.notEqual(s.phase,'targeting');
   if(s.phase==='command'||s.phase==='targeting'){
    const phase=s.phase,round=s.round,base=s.version;
    const ids=s.active.filter(id=>!Object.hasOwn(phase==='command'?s.commands:s.targets,id));
    for(const id of ids){
     if(s.phase!==phase)break;
     const v=tableMatchView(s,id),p=s.players.find(p=>p.id===id),options=v.ownAbilities?.filter(a=>a.available)||[],a=options[Math.floor(rng()*options.length)];
     const req={type:phase==='command'?'command':'target',version:base,round,phase,requestId:'q-'+s.version,...(phase==='command'?{ability:a?.id??null,rank:p.hand[0]}:{target:s.active.find(z=>z!==id)})};
     const action=rebaseTableAction(s,id,req);assert.ok(action);
     s=applyTableAction(s,id,action,s.updatedAt+1);
     assert.ok(s.receipts.some(z=>z.actor===id&&z.id===req.requestId));assert.equal(rebaseTableAction(s,id,req),null);
    }
   }else if(s.phase==='combat'){
    const p=s.players.find(p=>p.id===s.turn),v=tableMatchView(s,p.id);assert.ok(v.ownLegal.length);
    const req={type:'play',version:s.version,round:s.round,phase:s.phase,rank:v.ownLegal[Math.floor(rng()*v.ownLegal.length)],requestId:'q-'+s.version};
    s=applyTableAction(s,p.id,req,s.updatedAt+1);
    assert.equal(rebaseTableAction(s,p.id,req),null);
   }else s=advanceTableClock(s,s.deadline,rng);
   assert.ok(s.version>before.version);
   for(const p of s.players)assert.equal(p.hand.length+p.deck.length+p.played.length+p.spent.length,13);
   const v=tableMatchView(s,s.players[0].id);assert.ok(!('receipts'in v)&&v.players.every(p=>!('hand'in p)&&!('deck'in p)));
   if(!['reveal','finished'].includes(s.phase))assert.ok(!('targets'in v));
  }
 }
});
