import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FACTION_XP,UNIVERSAL_XP,abilityUnlocked,xpMilestone,xpForAbility,crystallineProgress,factionPlayable} from './faction-progression-v1221.mjs';
import {catalog,DECK_FACTIONS,starter,selectedDeck,entitledDeck,deckOwns,modeAbilities,normalizeDecks} from './deck-loadouts-v1156.mjs';
import {createDeckController} from './deck-loadout-ui-v1156.mjs';
const profile=(accountXp=0,factionXp={},wins=0,sessions=0,extra={})=>({progression:{accountXp,factionXp,wins,sessions,legacyUnlocks:{},...extra}});
test('all 34 faction and eight universal abilities have explicit milestones, no implicit free beta abilities',()=>{
 let count=0;const universal=new Set();
 for(const f of DECK_FACTIONS){
  const c=catalog(f);const local=c.filter(a=>!a.universal);count+=local.length;
  assert.deepEqual(local.map(a=>a.id).sort(),Object.keys(FACTION_XP[f]).sort(),f);
  for(const a of c){assert.notEqual(xpMilestone(f,a.id),null);if(a.universal)universal.add(a.id);}
 }
 assert.equal(count,34);assert.equal(universal.size,8);assert.deepEqual([...universal].sort(),Object.keys(UNIVERSAL_XP).sort());
 assert.deepEqual(Object.fromEntries(Object.entries(FACTION_XP).map(([f,ids])=>[f,Math.max(0,...Object.values(ids))])),{Diamonds:7500,Verd:10000,'Afton Down':10000,Boffin:7500,'Alien Collective':4000,Crystalline:0});
});
test('each milestone unlocks exactly at its faction or account threshold, with no XP deduction',()=>{
 for(const f of DECK_FACTIONS)for(const a of catalog(f)){
  const x=xpMilestone(f,a.id);
  const locked=a.universal?profile(x-1,{[f]:100000}):profile(100000,{[f]:x-1,Other:100000});
  const earned=a.universal?profile(x,{}):profile(100000,{[f]:x});
  const before=JSON.stringify(earned);
  if(x>0)assert.equal(deckOwns(locked,f,a.id),false,f+' '+a.id);
  assert.equal(deckOwns(earned,f,a.id),true,f+' '+a.id);
  assert.equal(JSON.stringify(earned),before);
  if(a.universal)assert.equal(xpForAbility(earned,f,a.id),x);
 }
});
test('authoritative progression overrides editable XP, founder and unlock flags; preserves prior purchases',()=>{
 const p={xp:999999,factions:{Verd:{xp:999999}},unlocks:{Verd:['apex']},founderCpPlaytest:true,...profile(0,{})};
 assert.equal(deckOwns(p,'Verd','apex'),false);assert.equal(deckOwns(p,'Diamonds','annex'),false);
 assert.equal(deckOwns(profile(0,{},0,0,{legacyUnlocks:{'Afton Down':['resource','ascend','full-offensive']}}),'Afton Down','countermeasure'),true);
 assert.equal(deckOwns(profile(0,{},0,0,{legacyUnlocks:{'Afton Down':['full-offensive']}}),'Afton Down','afton-straight-5'),true);
 assert.equal(deckOwns(profile(0,{},0,0,{founderCpPlaytest:true}),'Boffin','singularity'),true);
});
test('Crystalline requires either exactly 10k XP or 35 wins AND four qualifying sessions; saved grant is durable',()=>{
 for(const [xp,w,s,expected] of [[10000,0,3,false],[0,35,3,false],[9999,34,4,false],[10000,0,4,true],[0,35,4,true],[50000,500,1,false],[0,0,4,false]]){
  assert.equal(factionPlayable(profile(xp,{},w,s),'Crystalline'),expected);
 }
 assert.equal(factionPlayable(profile(0,{},0,0,{crystallineUnlocked:true}),'Crystalline'),true);
 assert.equal(factionPlayable(profile(0,{},0,0,{founderCpPlaytest:true}),'Crystalline'),false);
 assert.equal(crystallineProgress(profile()).matchesPerSession,3);
 assert.equal(crystallineProgress(profile()).breakMinutes,30);
});
test('saved decks retain raw locked abilities while entitled decks filter them; locked faction cannot be selected',async()=>{
 const data=normalizeDecks({decks:[{id:'c',name:'Crystal',faction:'Crystalline',abilities:['annex']},{id:'v',name:'Verd',faction:'Verd',abilities:['mutation','apex','boomerang']}],active:'c'});
 const p=profile(1000,{});assert.equal(selectedDeck(data,null,null,p).faction,'Diamonds');
 assert.equal(selectedDeck(data,'Crystalline','c',p).faction,'Diamonds');
 assert.deepEqual(entitledDeck(data.decks[1],p).abilities,['mutation','boomerang']);
 assert.deepEqual(data.decks[1].abilities,['mutation','apex','boomerang']);
 let saved=null;
 const api={loadDecks:async()=>({uid:'user',data,profile:p}),auth:async()=>({user:{id:'user'}}),saveDecks:async d=>{saved=d;}};
 const controller=createDeckController(api);await controller.load();
 await assert.rejects(controller.choose('c'),/sessions/);
 assert.equal(saved,null);
 await controller.choose('v');assert.equal(saved.active,'v');
 controller.setProfile(profile(10000,{},0,4));await controller.choose('c');assert.equal(controller.active.faction,'Crystalline');
 assert.deepEqual(modeAbilities(controller.active,'tables'),['annex']);
});
test('starter decks offer usable free CP choices and mode-specific limits remain unchanged',()=>{
 for(const f of DECK_FACTIONS){const d=starter(f,profile());assert.ok(d.abilities.length>=2);assert.ok(d.abilities.length<=5);assert.ok(d.abilities.every(id=>abilityUnlocked(profile(),f,id)))}
 const p=profile(10000,{'Alien Collective':4000});
 assert.deepEqual(modeAbilities({faction:'Alien Collective',abilities:['synaptic-network','ghost','annex']},'tables'),['synaptic-network','annex']);
 assert.equal(deckOwns(p,'Alien Collective','synaptic-network'),true);
});
test('client and edge share the exact canonical milestone policy',()=>{
 for(const f of ['faction-progression-v1221.mjs','deck-loadouts-v1156.mjs','arsenal-ownership-v1116.mjs'])assert.equal(readFileSync(f,'utf8'),readFileSync('supabase/functions/suits-pvp/'+f,'utf8'));
 const sql=readFileSync('supabase/migrations/20261224010000_faction_xp_progression.sql','utf8');
 assert.match(sql,/v_account_xp>=10000 or v_wins>=35\) and v_sessions>=4/);
 assert.match(sql,/interval '30 minutes'/);assert.match(sql,/having count\(\*\)>=3/);
 assert.match(sql,/grant execute on function public\.suits_progression_for\(uuid\) to service_role/);
 assert.match(sql,/grant execute on function public\.suits_progression_status\(\) to authenticated/);
 assert.match(sql,/where user_id=p_user and xp>0 and payload->>'mode'='career'/);
 assert.match(sql,/where user_id=p_user and xp>0 and mode in \('warfare','tables'\)/);
});
