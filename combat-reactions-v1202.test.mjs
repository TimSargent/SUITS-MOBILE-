import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {start,play,buy,next,ready,beginCommand,breakdown,deployedValue,chooseUniversal,chooseSabotageDiscard,reactionOptions,chooseReaction,botReaction,universalShop} from './suits-core.mjs';
import {catalog,starter,modeAbilities,DECK_FACTIONS} from './deck-loadouts-v1156.mjs';

function duel({enabled=true,cp=6,equipped=['ghost','reverse'],removed=14,enemy=[13,7,2],own=[removed,6,5],ghost=0,source='boomerang'}={}){
 const s=start(['Diamonds','Boffin'],{life:100,rounds:5,phasedRounds:true,universal:true,crystalCP:true,combatReactions:enabled,deckAbilities:[equipped,null]},()=>0.3);
 s.round=2;s.leader=1;s.turn=1;s.phase='play';
 const [a,b]=s.players;
 Object.assign(a,{cp,played:[...own],hand:[4,3],deck:[],discard:[],ghostRemaining:ghost});
 Object.assign(b,{played:[...enemy],hand:[8,9],deck:[],discard:[],ability:source==='boomerang'?'boomerang':'advanced'});
 if(source==='boomerang'){s.universalPending={side:1,kind:'boomerang'};assert.ok(chooseUniversal(s,1,null,0));}
 else{s.sabotagePending={actor:1,target:0};s.turn=0;assert.ok(chooseSabotageDiscard(s,0,0));}
 return s;
}
test('reaction-only catalog: all six factions, no command purchase, no online mode',()=>{
 for(const f of DECK_FACTIONS){
  const d={faction:f,abilities:['ghost','reverse']};
  assert.deepEqual(modeAbilities(d,'solo'),d.abilities);
  assert.deepEqual(modeAbilities(d,'warfare'),[]);assert.deepEqual(modeAbilities(d,'tables'),[]);
  assert.deepEqual(catalog(f).filter(x=>d.abilities.includes(x.id)).map(x=>x.cost),[2,4]);
  assert.ok(!starter(f).abilities.some(x=>d.abilities.includes(x)));
 }
 const s=start(['Diamonds','Verd'],{combatReactions:true,universal:true});s.phase='shop';s.players[0].cp=20;
 for(const id of ['ghost','reverse']){assert.equal(buy(s,0,id),false);assert.equal(universalShop(s,0).some(a=>a.id===id),false);}
});
test('Boomerang returns Ace, freezes combat, pass retains CP and resumes deployment',()=>{
 const s=duel();const a=s.players[0];assert.equal(a.played.length,2);assert.equal(a.hand.length,3);
 assert.equal(reactionOptions(s).points,11);assert.equal(reactionOptions(s).hpDamage,6);
 assert.equal(play(s,0,4),false);assert.equal(chooseReaction(s,1,'pass'),false);
 assert.ok(chooseReaction(s,0,'pass'));assert.equal(a.cp,6);assert.equal(s.reactionPending,undefined);
 assert.equal(chooseReaction(s,0,'ghost'),false);assert.ok(play(s,0,4));assert.equal(s.phase,'resolve');
});
test('Ghost charged only on acceptance, +2 for three rounds and no stacking',()=>{
 const s=duel({source:'systems-sabotage'});assert.ok(chooseReaction(s,0,'ghost'));const a=s.players[0];
 assert.equal(s.result.ghostBonus[0],2);assert.equal(s.result.details[0].upgrade,2);assert.equal(a.ghostRemaining,2);assert.equal(a.cp,9); // 6−2+5 round income
 for(let i=0;i<2;i++){
  assert.ok(beginCommand(s));assert.ok(next(s,()=>0.5));assert.ok(ready(s,()=>0.5));
  while(s.phase==='play'){const p=s.players[s.turn];assert.ok(play(s,s.turn,p.hand[0]));}
  assert.equal(s.result.ghostBonus[0],2);assert.equal(a.ghostRemaining,1-i);
 }
 assert.equal(duel({ghost:1,equipped:['ghost']}).reactionPending,undefined);
});
test('Reverse redirects full effective attack to card, discards at zero, never triggers itself',()=>{
 const s=duel();assert.ok(chooseReaction(s,0,'reverse-card',0));const b=s.players[1];
 assert.deepEqual(b.played,[7,2]);assert.ok(b.discard.includes(13));assert.equal(s.reactionPending,undefined);assert.equal(s.players[0].cp,2);assert.equal(s.players[0].reverseUsed,true);
 assert.ok(play(s,0,4));assert.equal(s.result.cards[1].length,2);assert.equal(s.result.reactionEvents[0].after,0);
});
test('Reverse partially reduces deployed score; validates target and cannot spend twice',()=>{
 const s=duel({removed:4,own:[4,6,5]});const a=s.players[0];const snapshot=JSON.stringify(s);
 assert.equal(chooseReaction(s,0,'reverse-card',99),false);assert.equal(JSON.stringify(s),snapshot);
 assert.ok(chooseReaction(s,0,'reverse-card',0));assert.equal(deployedValue(s.players[1],13,0),6);assert.equal(a.cp,2);assert.equal(chooseReaction(s,0,'reverse-hp'),false);
});
test('Reverse HP rounds up, applies at resolution, bypasses shields and logs direct damage',()=>{
 const s=duel();const b=s.players[1];assert.ok(chooseReaction(s,0,'reverse-hp'));assert.equal(b.life,100);assert.equal(s.players[0].cp,2);
 assert.ok(play(s,0,4));assert.equal(s.result.reactionEvents[0].amount,6);assert.equal(s.result.reactionEvents[0].damage,6);
 assert.equal(s.result.damage[1],6+Math.max(0,s.result.scores[0]-s.result.scores[1]));
 assert.equal(b.life,100-s.result.damage[1]);
});
test('only equipped and affordable abilities offer a reaction; legacy and normal cleanup do not',()=>{
 for(const o of [{enabled:false},{equipped:[]},{cp:1},{cp:3,equipped:['reverse']}])assert.equal(duel(o).reactionPending,undefined);
 const s=duel({cp:3});assert.ok(reactionOptions(s).ghost);assert.equal(reactionOptions(s).reverse,false);assert.equal(chooseReaction(s,0,'reverse-hp'),false);assert.ok(chooseReaction(s,0,'pass'));assert.ok(play(s,0,4));assert.equal(s.reactionPending,undefined);
});
test('sabotage can offer Reverse and resumes resolution without redeployment',()=>{
 const s=duel({source:'systems-sabotage'});assert.ok(chooseReaction(s,0,'reverse-card',0));assert.equal(s.phase,'resolve');assert.equal(s.result.cards[0].length,2);assert.equal(s.result.cards[1].length,2);
});
test('AI uses only legal choices; engine mirrors are identical',()=>{
 const s=duel();assert.ok(botReaction(s));assert.equal(s.reactionPending,undefined);
 for(const path of ['engine-v1109.mjs','deck-loadouts-v1156.mjs','combat-reactions-v1202.mjs'])assert.equal(readFileSync(path,'utf8'),readFileSync('supabase/functions/suits-pvp/'+path,'utf8'));
});

test('stored solo reactions keep the legacy server projection and full order, including collectible selections',async()=>{
 const {storageDecks,normalizeDecks,selectedDeck}=await import('./deck-loadouts-v1156.mjs');
 const valid={id:'reaction-demo',name:'Reaction Demo',faction:'Diamonds',abilities:['ghost','retreat','reverse','shield','boomerang'],cardSelections:{'13':'DIA-01-00007-13'}};
 const data={active:valid.id,decks:[valid]};
 const stored=storageDecks(data);
 assert.deepEqual(stored.decks[0].abilities,['retreat','shield','boomerang']);
 assert.deepEqual(stored.decks[0].soloAbilities,valid.abilities);
 assert.deepEqual(normalizeDecks(stored),data);
 const [legacy]=stored.decks.map(({soloAbilities,...rest})=>rest);
 assert.equal(selectedDeck({active:valid.id,decks:[legacy]},'Diamonds',valid.id,{founderCpPlaytest:true}).id,valid.id);
 assert.deepEqual(modeAbilities(selectedDeck(stored,'Diamonds',valid.id,{founderCpPlaytest:true}),'warfare'),legacy.abilities);
 assert.deepEqual(normalizeDecks({...stored,decks:[{...stored.decks[0],soloAbilities:['ghost','reverse','elite']}]}).decks[0].abilities,legacy.abilities);
 assert.deepEqual(storageDecks(stored),stored);
});
test('deck controller preserves reaction metadata through save, re-load and selecting from PvP UI',async()=>{
 const {createDeckController}=await import('./deck-loadout-ui-v1156.mjs');
 // The UI imports versioned modules; Node supports their URL query specifiers.
 let stored;
 const api={loadDecks:async()=>({uid:'a',data:stored,profile:{founderCpPlaytest:true}}),auth:async()=>({user:{id:'a'}}),saveDecks:async data=>{stored=structuredClone(data)}};
 const deck={id:'r',name:'Reactions',faction:'Verd',abilities:['mutation','ghost','reverse','boomerang']};
 const c=createDeckController(api);await c.load('Verd');await c.write({active:'r',decks:[deck]});
 assert.deepEqual(stored.decks[0].abilities,['mutation','boomerang']);
 const online=createDeckController(api);await online.load('Verd');await online.choose('starter:Verd');await online.choose('r');
 assert.deepEqual(online.active.abilities,deck.abilities);
 assert.deepEqual(stored.decks[0].soloAbilities,deck.abilities);
});
