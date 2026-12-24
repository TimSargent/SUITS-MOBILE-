import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UNIVERSAL} from './universal-abilities-v1155.mjs';
import {UNIVERSAL as edgeUniversal} from './supabase/functions/suits-pvp/universal-abilities-v1155.mjs';
import {catalog,DECK_FACTIONS} from './deck-loadouts-v1156.mjs';
import {catalog as edgeCatalog} from './supabase/functions/suits-pvp/deck-loadouts-v1156.mjs';
import * as core from './suits-core.mjs';
import * as edgeCore from './supabase/functions/suits-pvp/suits-core.mjs';
import * as online from './supabase/functions/suits-pvp/pvp-core-adapter-v1115.mjs';
import {startTableMatch,tableMatchView,applyTableAction} from './supabase/functions/suits-pvp/tables-engine.mjs';
import {commandAssessment} from './stratos-command-v1204.mjs';
const id='boomerang',rng=()=>.3,now=1000;
const item=rows=>rows.find(x=>x.id===id);
const loadout=faction=>({id:'fixture',name:'Fixture',faction,abilities:[id]});
test('Boomerang costs six everywhere and all other universal prices remain unchanged',()=>{
 assert.deepEqual(UNIVERSAL.map(x=>[x.id,x.cost]),[['zombify',1],['illegal-upgrade',2],[id,6],['warp-world',6],['shield-breaker',6],['annex',7]]);
 assert.deepEqual(edgeUniversal,UNIVERSAL);
 for(const faction of DECK_FACTIONS)for(const get of [catalog,edgeCatalog])assert.equal(item(get(faction)).cost,6,faction);
});
for(const [name,engine] of [['Career and Competitive',core],['shared authoritative Warfare core',edgeCore]])test(name+' rejects 5 CP and charges exactly 6 for every faction',()=>{
 for(const faction of DECK_FACTIONS){
  const s=engine.start([faction,'Diamonds'],{...engine.standardRules(),universal:true,crystalCP:true,deckAbilities:[[id],[]]},rng);
  s.phase='shop';s.round=3;const p=s.players[0];p.cp=5;
  assert.equal(item(engine.universalShop(s,0)).cost,6);assert.equal(item(engine.universalShop(s,0)).available,false);
  assert.equal(engine.buy(s,0,id),false);assert.equal(p.cp,5);assert.equal(p.pending,null);
  p.cp=6;assert.equal(item(engine.universalShop(s,0)).available,true);assert.ok(engine.buy(s,0,id));assert.equal(p.cp,0);assert.equal(p.pending,id);assert.equal(p.concealedCommand.cost,6);
  assert.equal(engine.buy(s,0,id),false,'cannot double purchase');
 }
});
test('Warfare public server authorizes against 6 CP, never against a client-supplied price',()=>{
 for(const ranked of [false,true])for(const faction of (ranked?core.factions:DECK_FACTIONS)){
  const s=online.startOnline([faction,'Diamonds'],{ranked,universal:true,loadouts:[loadout(faction),loadout('Diamonds')],profiles:[{xp:1000},{xp:1000}]},rng,now);
  s.phase='shop';s.round=3;s.choices=[false,false];s.clock.stage='command';s.players[0].cp=5;
  assert.equal(item(online.onlineView(s,0).players[0].shop).cost,6);
  const action={action:'shop',ability:id,cost:3};
  assert.equal(online.applyOnlineAction(s,0,action,rng,now+1),false);assert.equal(s.players[0].cp,5);
  s.players[0].cp=6;assert.ok(online.applyOnlineAction(s,0,action,rng,now+1));
  assert.equal(s.players[0].cp,0);assert.equal(s.players[0].concealedCommand.cost,6);
  assert.equal(online.onlineView(s,1).players[0].cp,6,'private purchase stays concealed until activation');
 }
});
test('Tables 2–5 players uses the same cost and server-side affordability for every faction',()=>{
 for(const n of [2,3,4,5])for(const faction of DECK_FACTIONS){
  const seats=Array.from({length:n},(_,i)=>({id:'p'+i,faction:i===0?faction:'Diamonds',deckAbilities:[id]}));
  const s=startTableMatch(seats,{now,rng,arsenal:true,careerFlow:true,specialized:true,universal:true});
  Object.assign(s,{phase:'command',round:2,active:seats.map(p=>p.id),commands:{},targets:{},turn:null,deadline:now+20000});
  s.players[0].cp=5;const action={type:'command',ability:id,version:s.version,cost:3};
  const low=item(tableMatchView(s,'p0').ownAbilities);assert.equal(low.cost,6);assert.equal(low.available,false);
  assert.throws(()=>applyTableAction(s,'p0',action,now+1),/insufficient CP/i);assert.equal(s.players[0].cp,5);
  s.players[0].cp=6;assert.equal(item(tableMatchView(s,'p0').ownAbilities).available,true);
  const result=applyTableAction(s,'p0',action,now+1);assert.equal(result.players[0].cp,0);assert.equal(result.players[0].concealedCommand.cost,6);
  assert.equal(tableMatchView(result,'p1').players[0].cp,6);
 }
});
test('STRATOS cannot spend five CP on Boomerang',()=>{
 const s=core.start(['Diamonds','Verd'],{...core.standardRules(),universal:true,crystalCP:true,combatReactions:true,deckAbilities:[[],[id]]},rng);
 s.phase='shop';s.round=3;s.players[1].cp=5;s.players[1].hand=[10,11,12,13,14];
 assert.notEqual(commandAssessment(s).choice,id);
 s.players[1].cp=6;assert.equal(commandAssessment(s).choice,id);
});
