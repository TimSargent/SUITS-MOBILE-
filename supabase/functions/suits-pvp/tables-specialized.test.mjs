import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startTableMatch,applyTableAction,advanceTableClock,tableMatchView} from './tables-engine.mjs';
const F=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
test('specialized Tables: 1000 matches, reaction choices, finite decks and privacy',()=>{
 for(let n=2;n<=5;n++)for(let seed=1;seed<=250;seed++){
 let x=seed;const rng=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
 let s=startTableMatch(Array.from({length:n},(_,i)=>({id:'p'+i,faction:F[(i+seed)%6]})),{now:1000,rng,arsenal:true,careerFlow:true,specialized:true,startingHp:30});let steps=0;
 while(s.phase!=='finished'){
  assert.ok(++steps<240);const before=s;const act=(id,a)=>applyTableAction(s,id,{...a,version:s.version},s.updatedAt+1);
  if(s.phase==='command'){const id=s.active.find(id=>!Object.hasOwn(s.commands,id)),v=tableMatchView(s,id),a=v.ownAbilities.filter(a=>a.available),p=s.players.find(p=>p.id===id),choice=a[Math.floor(rng()*a.length)];s=act(id,{type:'command',ability:choice?.id??null,rank:p.hand[0],other:p.spent[0]})}
  else if(s.phase==='targeting'){const id=s.active.find(id=>!Object.hasOwn(s.targets,id));s=act(id,{type:'target',target:s.active.filter(z=>z!==id)[Math.floor(rng()*(s.active.length-1))]})}
  else if(s.phase==='reaction'){const q=tableMatchView(s,s.turn).ownReaction;assert.ok(q);s=q.kind==='advanced'&&q.sabotage&&q.enemyRanks.length?act(s.turn,{type:'react',rank:2,other:q.enemyRanks[0],sabotage:true}):advanceTableClock(s,s.deadline,rng)}
  else if(s.phase==='combat'){const id=s.turn,v=tableMatchView(s,id),a=v.ownSpecial;if(a?.fuse?.length>=2)s=act(id,{type:'fuse',rank:a.fuse[0],other:a.fuse[1]});else if(a?.infiltrate)s=act(id,{type:'infiltrate'});else if(a?.reserve&&v.ownLegal.length)s=act(id,{type:'reserve',rank:v.ownLegal[0]});else if(v.ownLegal.length)s=act(id,{type:'play',rank:v.ownLegal[Math.floor(rng()*v.ownLegal.length)]});else s=advanceTableClock(s,s.deadline,rng)}
  else s=advanceTableClock(s,s.deadline,rng);
  assert.equal(s.version,before.version+1);
  for(const p of s.players){assert.ok(p.cp>=0);const v=tableMatchView(s,p.id);assert.ok(v.players.every(z=>!('hand'in z)&&!('deck'in z)&&!('owners'in z)));if(!['reveal','finished'].includes(s.phase))assert.ok(!('targets'in v));if(s.phase==='reaction'&&p.id!==s.turn)assert.ok(!v.ownReaction);const ownBoard=s.players.reduce((a,q)=>a+q.played.filter((r,i)=>r<20000&&(q.owners?.[i]??q.id)===p.id).length,0);assert.equal(p.hand.length+p.deck.length+p.spent.length+(p.removed?.length??0)+Number(p.reserve!=null)+ownBoard,13)}
 }
 }
});
