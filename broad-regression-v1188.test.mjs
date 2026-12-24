import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as browser from './pvp-core-adapter-v1115.mjs';
import * as edge from './supabase/functions/suits-pvp/pvp-core-adapter-v1115.mjs';
import * as core from './suits-core.mjs';
import * as edgeCore from './supabase/functions/suits-pvp/suits-core.mjs';
import * as decks from './deck-loadouts-v1156.mjs';
import * as edgeDecks from './supabase/functions/suits-pvp/deck-loadouts-v1156.mjs';

const rng=()=>.42,now=1000;
const loadouts=[
 {id:'ved',name:'Verd test',faction:'Verd',abilities:['boomerang','apex']},
 {id:'dia',name:'Diamonds test',faction:'Diamonds',abilities:['shield-breaker']},
];
const profiles=[{xp:4000},{xp:4000}]; // universal XP earned, no faction XP
const options={universal:true,aftonExpanded:true,loadouts,profiles};
const start=adapter=>adapter.startOnline(['Verd','Diamonds'],options,rng,now);
function targeting(adapter){
 const s=start(adapter);
 s.players[0].hand=[2,3,4,6];
 s.players[1].hand=[7,8,9,10];
 s.players[0].ability='boomerang';
 s.leader=s.turn=0;
 for(const [i,rank] of [[0,2],[1,7],[0,3],[1,8],[0,4],[1,9]])assert.ok(adapter.applyOnlineAction(s,i,{action:'play',rank},rng,now+1));
 return s;
}

test('canonical engine, transport and server-side loadout validation do not drift',()=>{
 for(const file of ['engine-v1109.mjs','pvp-core-adapter-v1115.mjs','suits-core.mjs','cp-economy-v1122.mjs','deck-loadouts-v1156.mjs','universal-abilities-v1155.mjs']){
  assert.equal(readFileSync(file,'utf8'),readFileSync('supabase/functions/suits-pvp/'+file,'utf8'),file);
 }
});

test('modern and older clients negotiate identical browser and edge rules; Reckoning remains solo-only',()=>{
 for(const opts of [{},options]){
  const a=browser.startOnline(['Verd','Diamonds'],opts,rng,now);
  const b=edge.startOnline(['Verd','Diamonds'],opts,rng,now);
  assert.deepEqual(a,b);
  assert.equal(a.cfg.universal,opts.universal??false);
  assert.equal(a.cfg.aftonExpanded,opts.aftonExpanded??false);
  assert.equal(a.cfg.reckoning,undefined);
 }
 assert.deepEqual(start(edge).cfg.deckAbilities,[['boomerang'],['shield-breaker']]);
 assert.equal(edgeCore.shopFor('Afton Down',{}).some(a=>a.id==='reckoning'),false);
 assert.equal(edgeCore.shopFor('Afton Down',{reckoning:true}).some(a=>a.id==='reckoning'),true);
});

for(const [name,adapter] of [['browser transport',browser],['edge transport',edge]]){
 test(name+' authorizes Boomerang targets and excludes the returned card from legal ranks',()=>{
  const s=targeting(adapter);
  assert.equal(s.clock.stage,'universal');
  assert.equal(s.clock.deadline,new Date(now+1+20000).toISOString());
  assert.equal(adapter.onlineView(s,0).universalReaction.kind,'boomerang');
  assert.equal(adapter.onlineView(s,1).universalReaction,undefined);
  assert.equal(adapter.onlineView(s,0).players[1].hand,undefined);
  const before=structuredClone(s);
  assert.equal(adapter.applyOnlineAction(s,1,{action:'universal-choice',other:2},rng,now+1),false);
  assert.equal(adapter.applyOnlineAction(s,0,{action:'universal-choice',other:99},rng,now+1),false);
  assert.deepEqual(s,before);
  assert.ok(adapter.applyOnlineAction(s,0,{action:'universal-choice',other:2},rng,now+1));
  assert.equal(s.clock.stage,'combat');
  const hand=adapter.onlineView(s,1).players[1];
  assert.equal(hand.hand.length,2);
  assert.deepEqual(hand.legalRanks,[10]);
  const blocked=hand.hand.find(r=>r!==10);
  const after=structuredClone(s);
  assert.equal(adapter.applyOnlineAction(s,1,{action:'play',rank:blocked},rng,now+1),false);
  assert.deepEqual(s,after);
  assert.ok(adapter.applyOnlineAction(s,1,{action:'play',rank:10},rng,now+1));
  assert.equal(s.clock.stage,'resolve');
 });
 test(name+' automatically resolves an expired universal target rather than stalling',()=>{
  const s=targeting(adapter);
  assert.ok(adapter.advanceOnlineClock(s,Date.parse(s.clock.deadline),rng));
  assert.equal(s.clock.stage,'combat');
  assert.equal(s.universalPending,undefined);
  assert.deepEqual(adapter.onlineView(s,1).players[1].legalRanks,[10]);
 });
}
for(const [name,engine] of [['browser core',core],['edge core',edgeCore]])test(name+' reports Shield Breaker misplay when no target was deployed',()=>{
 const s=engine.start(['Verd','Diamonds'],{...engine.standardRules(),universal:true,life:100},rng);
 s.players[0].hand=[2,3,4];s.players[1].hand=[];s.players[0].ability='shield-breaker';s.leader=s.turn=0;
 for(const r of [2,3,4])assert.ok(engine.play(s,0,r));
 assert.deepEqual(s.result.universalEvents,[{kind:'shield-breaker',side:0,target:1,miss:true}]);
});

test('edge preserves valid collectible loadout slots and rejects malformed or cross-faction selections',()=>{
 const d={id:'d',name:'Deck',faction:'Diamonds',abilities:[],cardSelections:{1:null,13:'DIA-01-00007-13'}};
 for(const api of [decks,edgeDecks]){
  assert.deepEqual(api.validateDeck(d),d);
  assert.deepEqual(api.selectedDeck({decks:[d],active:'d'},'Diamonds','d',{}).cardSelections,d.cardSelections);
  assert.equal(api.validateDeck({...d,cardSelections:{13:'VERD-01-00007-13'}}),null);
  assert.equal(api.validateDeck({...d,cardSelections:{1:'DIA-01-00007-13'}}),null);
 }
});
