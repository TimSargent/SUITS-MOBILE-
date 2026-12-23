import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog,DECK_FACTIONS} from './deck-loadouts-v1156.mjs';
import {CP_NAMES,duelAbilityStatuses,tableAbilityStatuses,recordCpEffect} from './cp-status-model-v1207.mjs';
import {createActionFeed} from './combat-action-feed-v1205.mjs';
import {statusRowsMarkup,createStatusTracker} from './combat-status-v1206.mjs';
import {start,standardRules,next,prepare,ready,DRONE} from './suits-core.mjs';
import {onlineView,startOnline} from './pvp-core-adapter-v1115.mjs';
import {tableMatchView,startTableMatch,applyTableAction} from './supabase/functions/suits-pvp/tables-engine.mjs';
const ids=[...new Set(DECK_FACTIONS.flatMap(f=>catalog(f).map(a=>a.id)))];
const opts={...standardRules(),universal:true,combatReactions:true,reckoning:true};
function duel(){const s=start(['Boffin','Verd'],opts,()=>.3);s.round=3;s.phase='prepare';return s}
const row=(s,id,actor=1)=>duelAbilityStatuses(s,0).find(x=>x.id===id&&(x.actor===actor||x.actor===null));
test('every equipped CP catalog entry is represented by the common status model',()=>{
 assert.equal(ids.filter(id=>!CP_NAMES[id]).length,0);assert.equal(ids.length,40);
 assert.equal(readFileSync('cp-status-model-v1207.mjs','utf8'),readFileSync('supabase/functions/suits-pvp/cp-status-model-v1207.mjs','utf8'));
});
test('all purchased enemy abilities are hidden in command and preparation, except publicly activated Warp World',()=>{
 for(const id of ids){const s=duel();const b=s.players[1];b.pending=id;b.ability=id;b.target=14;b.offensiveLength=5;s.phase='shop';assert.deepEqual(duelAbilityStatuses(s,0),[],id);
 s.phase='prepare';assert.equal(duelAbilityStatuses(s,0).some(x=>x.id===id),id==='warp-world',id);
 s.phase='play';assert.equal(duelAbilityStatuses(s,0).some(x=>x.id===id),id==='warp-world',id);}
});
test('actual draw, recall, retreat, intel and discard-upgrade effects are logged with counts only',()=>{
 for(const id of ['regen','restore','growth','retreat','recall','surveil','analysis','zombify','illegal-upgrade']){
  const s=duel(),b=s.players[1];s.phase='shop';b.pending=id;b.life=8;b.hand=[2,3,4];b.discard=[12,13,14];b.deck=[5,6,7,8,9,10];
  if(id==='zombify'||id==='illegal-upgrade')b.universalPick=id==='zombify'?[0]:[0,1];
  assert.ok(next(s,()=>.3),id);
  if(id==='retreat'||id==='recall'){assert.ok(!row(s,id),id);assert.ok(prepare(s,1,2,id==='recall'?12:null,()=>.3),id);}
  if(id==='surveil'||id==='analysis'){assert.ok(!row(s,id),id);assert.ok(ready(s,()=>.3),id);}
  const r=row(s,id);assert.ok(r,id);assert.equal(r.state,'resolved',id);assert.ok(!JSON.stringify(r).includes('rank'));assert.ok(!JSON.stringify(r).includes('target'));
  const feed=createActionFeed();assert.ok(feed(s).some(e=>e.side===1&&e.title.includes(CP_NAMES[id])),id);
 }
});
test('catalog combat outcomes show at their actual trigger; no score or shield on selection',()=>{
 for(const id of ['shield','iron','elite','overgrowth','predatory','apex','harmony','singularity','mutation','overclock']){
  const s=duel(),b=s.players[1];b.ability=id;b.target=14;s.phase='play';
  assert.ok(!row(s,id),id);
  s.phase='resolve';s.result={round:s.round,abilities:[null,id],targets:[null,14],details:[{}, {upgrade:4}],rawDamage:[0,8],blocked:[0,3],cards:[[],[]]};
  assert.match(row(s,id).state,/resolved/,id);
 }
});
test('all discrete combat and reaction effects produce the named public banner',()=>{
 const cases={
 boomerang:s=>s.universalEvents=[{kind:'boomerang',side:1,target:0,rank:14}],
 annex:s=>s.universalEvents=[{kind:'annex',side:1,target:0,rank:9,other:8}],
 'shield-breaker':s=>s.universalEvents=[{kind:'shield-breaker',side:1,target:0,before:10,after:5}],
 advanced:s=>s.reconLog=[{side:1,ownRank:2,opposingRank:14}],
 'systems-sabotage':s=>s.sabotageLog=[{actor:1,target:0,rank:14}],
 'undying-roots':s=>s.undyingRootsLog=[{side:1,rank:9}],
 symbiosis:s=>s.verdDiscardLog=[{side:1,ability:'symbiosis',rank:7,other:8,points:15}],
 'parasitic-roots':s=>s.verdDiscardLog=[{side:1,ability:'parasitic-roots',rank:9,points:10}],
 'mass-extinction':s=>{s.phase='resolve';s.result={round:s.round,massExtinction:[{side:1,damage:5}]}},
 assassin:s=>s.aftonEvents=[{type:'assassin',side:1,rank:14}],
 reckoning:s=>s.aftonEvents=[{type:'reckoning',side:1,hit:true,rank:4,damage:4}],
 countermeasure:s=>s.aftonEvents=[{type:'countermeasure',side:1,effect:'overclock'}],
 infiltration:s=>s.infiltrationSwap={side:1,rank:14},
 reverse:s=>s.reactionEvents=[{kind:'reverse-hp',side:1,actor:0,amount:5}],
 ghost:s=>s.players[1].ghostRemaining=3,
 'swarm-ascendancy':s=>{s.players[1].ability='swarm-ascendancy';s.players[1].played=[DRONE]},
 'full-offensive':s=>{s.players[1].ability='full-offensive';s.players[1].played=[2,3,4,5]},
 'warp-world':s=>s.players[1].ability='warp-world'
 };
 for(const [id,setup] of Object.entries(cases)){const s=duel();s.phase='play';setup(s);assert.ok(row(s,id),id)}
});
test('viewer-specific refund never reveals a failed enemy preparation; status changes expire with engagement',()=>{
 const s=duel();recordCpEffect(s,1,'swarm-ascendancy','refunded','4 CP RETURNED',{privateOnly:true});assert.ok(!row(s,'swarm-ascendancy'));
 assert.equal(duelAbilityStatuses(s,1)[0].side,0);
 recordCpEffect(s,1,'regen','resolved','+2 HP RESTORED');
 assert.match(statusRowsMarkup(duelAbilityStatuses(s,0)),/ENEMY REGENERATION RESOLVED/);
 s.phase='shop';s.round++;assert.equal(duelAbilityStatuses(s,0).length,0);
});
test('Tables shows Synaptic Network only after reserve/release; straights become visible at fourth deployment',()=>{
 const s=startTableMatch([{id:'a',faction:'Alien Collective'},{id:'b',faction:'Afton Down'}],{arsenal:true,specialized:true,aftonExpanded:true,universal:true,now:100,rng:()=>.3});
 s.round=3;s.phase='combat';const [a,b]=s.players;a.ability='synaptic-network';b.ability='afton-straight-4';b.offensiveLength=4;
 assert.equal(tableAbilityStatuses(s,'a').length,0);
 const before=tableMatchView(s,'a');assert.equal(before.players[1].ability,null);assert.equal(before.players[1].limit,3);
 a.reserve=106;assert.ok(tableAbilityStatuses(s,'b').some(x=>x.id==='synaptic-network'&&x.state==='active'));
 delete a.reserve;s.abilityEvents=[{round:3,kind:'synaptic-network',actor:'a',rank:106}];b.played=[2,3,4,5];
 const view=tableMatchView(s,'a');assert.ok(view.cpStatuses.some(x=>x.id==='synaptic-network'&&x.state==='resolved'));assert.ok(view.cpStatuses.some(x=>x.id==='afton-straight-4'));assert.equal(view.players[1].limit,4);
 assert.ok(!JSON.stringify(view.cpStatuses).includes('rank'));
});
test('new network banners animate only on their first public transition',()=>{
 const tracker=createStatusTracker(),s=duel();recordCpEffect(s,1,'regen','resolved','+2 HP RESTORED');const rows=duelAbilityStatuses(s,0);
 assert.match(statusRowsMarkup(rows,{fresh:tracker('m',3,rows)}),/data-fresh="true"/);assert.match(statusRowsMarkup(rows,{fresh:tracker('m',3,rows)}),/data-fresh="false"/);
});
test('Warfare server projection conceals command choices and unearned deployment limits from both viewers',()=>{
 const s=startOnline(['Boffin','Verd'],{universal:true},()=>.3,1000);
 s.round=3;s.phase='prepare';s.players[0].ability='full-offensive';s.players[0].offensiveLength=5;s.players[1].ability='mutation';s.players[1].target=14;
 let a=onlineView(s,0),b=onlineView(s,1);
 assert.equal(a.players[1].ability,undefined);assert.equal(a.players[1].target,undefined);
 assert.equal(b.players[0].ability,undefined);assert.equal(b.players[0].deploymentLimit,3);
 assert.deepEqual(a.cpStatuses,[]);assert.deepEqual(b.cpStatuses,[]);
 s.phase='play';s.players[0].played=[2,3,4,5];s.players[1].played=[14];
 a=onlineView(s,0);b=onlineView(s,1);
 assert.ok(a.cpStatuses.some(x=>x.id==='mutation'&&x.side===1));assert.ok(b.cpStatuses.some(x=>x.id==='mutation'&&x.side===0));assert.equal(b.players[0].deploymentLimit,5);
 assert.ok(!JSON.stringify(a.cpStatuses).includes('target'));
});
test('both four- and five-card Tables straight purchases stay secret until an extra card deploys',()=>{
 for(const length of [4,5]){
  const s=startTableMatch([{id:'a',faction:'Afton Down'},{id:'b',faction:'Verd'}],{arsenal:true,specialized:true,aftonExpanded:true,universal:true,now:100,rng:()=>.3});
  s.round=3;s.phase='combat';const p=s.players[0];p.ability='afton-straight-'+length;p.offensiveLength=length;p.played=[2,3,4];
  assert.ok(!tableMatchView(s,'b').cpStatuses.some(x=>x.id===p.ability));assert.equal(tableMatchView(s,'b').players[0].limit,3);
  p.played.push(5);assert.ok(tableMatchView(s,'b').cpStatuses.some(x=>x.id===p.ability));assert.equal(tableMatchView(s,'b').players[0].limit,length);
 }
});
test('both viewers see correct owner colors and no enemy purchase through any catalog entry in Tables',()=>{
 const s=startTableMatch([{id:'a',faction:'Alien Collective'},{id:'b',faction:'Verd'}],{arsenal:true,specialized:true,aftonExpanded:true,universal:true,now:100,rng:()=>.3});
 s.phase='command';s.round=3;s.commands={};
 for(const id of ids){s.players[0].ability=id;s.players[0].offensiveLength=5;const v=tableMatchView(s,'b');assert.equal(v.players[0].ability,null,id);assert.equal(v.cpStatuses.length,0,id)}
});
test('a publicly deployed boost resolves rather than mysteriously disappearing after its card leaves',()=>{
 const s=duel(),p=s.players[1];s.phase='play';p.ability='overclock';p.target=14;p.played=[14];recordCpEffect(s,1,'overclock','active','+4 SCORE');
 assert.equal(row(s,'overclock').state,'active');p.played=[];assert.equal(row(s,'overclock').state,'resolved');assert.match(row(s,'overclock').detail,/NO BONUS/);
});
test('Reverse pending and resolved HP status are viewer-relative and report actual damage only',()=>{
 const s=duel();s.phase='play';const event={kind:'reverse-hp',side:1,actor:0,amount:6};s.reactionEvents=[event];
 assert.match(row(s,'reverse').detail,/UP TO 6 DAMAGE TO YOUR HP/);
 assert.match(duelAbilityStatuses(s,1).find(x=>x.id==='reverse').detail,/UP TO 6 DAMAGE TO ENEMY HP/);
 s.phase='resolve';s.result={round:s.round};event.damage=0;
 assert.match(row(s,'reverse').detail,/NO ADDITIONAL HP LOST · YOU WERE ALREADY DEFEATED/);
 event.damage=2;assert.match(row(s,'reverse').detail,/YOUR HP −2 · 6 POTENTIAL/);
});
test('many status rows show one readable active effect and an expandable list',()=>{
 const s=duel();s.phase='play';recordCpEffect(s,1,'regen','resolved','+2 HP RESTORED');recordCpEffect(s,0,'advanced','resolved','ONE CARD DISCARDED');s.players[0].ghostRemaining=2;
 const markup=statusRowsMarkup(duelAbilityStatuses(s,0));assert.equal((markup.match(/class="cp-status-rail"/g)||[]).length,1);
 assert.match(markup,/data-state="active"[\s\S]*class="cp-status-completed"/);
 assert.match(markup,/ENEMY REGENERATION RESOLVED/);assert.match(markup,/YOUR ADVANCED RECON RESOLVED/);
 const css=readFileSync('combat-action-feed-v1205.css','utf8');assert.match(markup,/class="cp-status-disclosure"/);assert.match(css,/\.cp-status-disclosure[^}]*position:absolute/);
 assert.match(css,/container-type:inline-size;min-height:min-content;height:auto/);
});
