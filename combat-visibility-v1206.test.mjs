import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createActionFeed} from './combat-action-feed-v1205.mjs';
import {publicAbilityStatuses,statusMarkup,publicEnemyForAdvice} from './combat-status-v1206.mjs';
import {start,standardRules,DRONE} from './suits-core.mjs';
import {beginTrace,trace} from './match-replay-v1075.mjs';
import {reward,blank} from './progression-v1104.mjs';
import {collect} from './medals-v1071.mjs';
const fixture=()=>{const s=start(['Boffin','Verd'],{...standardRules(),universal:true,combatReactions:true,life:15,deckAbilities:[null,null]},()=>.3);s.round=3;s.phase='prepare';beginTrace(s,'test');return s};
test('no enemy purchase, private prep, targeted hand card, recon refund, or armed sabotage is shown to the player',()=>{
 for(const id of ['boomerang','annex','shield-breaker','overclock','mutation','advanced','surveil','analysis','recall','retreat','resource','zombify','illegal-upgrade','singularity','shield','iron','elite','overgrowth','swarm-ascendancy','full-offensive','mass-extinction','countermeasure','infiltration','undying-roots']){
  const s=fixture(),b=s.players[1];b.pending=id;trace(s,'purchase',1,{ability:id,cost:3});b.ability=id;b.target=14;b.sabotageArmed=true;trace(s,'prepare',1,{ability:id});const feed=createActionFeed();
  assert.deepEqual(feed(s),[],id);assert.deepEqual(publicAbilityStatuses(s),[],id);
  s.phase='play';assert.deepEqual(feed(s),[],id);assert.deepEqual(publicAbilityStatuses(s),[],id);
 }
});
test('enemy Boomerang stays hidden until the actual public return; enemy Overclock until boosted deployment',()=>{
 const s=fixture(),b=s.players[1],feed=createActionFeed();b.ability='boomerang';assert.deepEqual(feed(s),[]);s.phase='play';s.universalPending={side:1,kind:'boomerang'};assert.deepEqual(feed(s),[]);
 s.universalEvents=[{kind:'boomerang',side:1,target:0,rank:14}];assert.match(feed(s)[0].title,/Enemy Boomerang activated/);
 delete s.universalPending;b.ability='overclock';b.target=14;b.played=[9];assert.deepEqual(feed(s),[]);assert.ok(!publicAbilityStatuses(s).some(x=>x.id==='overclock'));
 b.played.push(14);assert.match(feed(s)[0].title,/Enemy Overclock activated/);assert.equal(publicAbilityStatuses(s).find(x=>x.id==='overclock').detail,'+4 SCORE');assert.deepEqual(feed(s),[]);
});
test('Warp is public before play, resolved on final result and cleared on next command',()=>{
 const s=fixture();s.players[1].ability='warp-world';
 assert.match(statusMarkup(s),/WARP WORLD ACTIVE · LOWEST SCORE WINS/);
 s.phase='end';s.result={round:s.round,warp:true};assert.match(statusMarkup(s),/WARP WORLD RESOLVED · LOWEST SCORE WINS/);
 s.phase='shop';s.round++;assert.equal(statusMarkup(s),'');
});
test('Ghost duration follows actual engine state and is not mislabeled after last engagement',()=>{
 const s=fixture();s.phase='play';s.players[1].ghostRemaining=3;
 assert.match(statusMarkup(s),/ENEMY GHOST ACTIVE.*3 ENGAGEMENTS LEFT/);
 s.phase='resolve';s.result={round:s.round,ghostBonus:[0,2]};s.players[1].ghostRemaining=2;
 assert.match(statusMarkup(s),/2 FUTURE ENGAGEMENTS/);
 s.round++;s.phase='shop';assert.match(statusMarkup(s),/2 ENGAGEMENTS LEFT/);
 s.players[1].ghostRemaining=0;assert.equal(statusMarkup(s),'');
 s.phase='end';s.result={round:s.round,ghostBonus:[0,2]};assert.match(statusMarkup(s),/RESOLVED/);assert.doesNotMatch(statusMarkup(s),/ACTIVE/);
});
test('public swarm and extra deployment statuses only appear on real deployments',()=>{
 const s=fixture();s.phase='play';const b=s.players[1];b.ability='swarm-ascendancy';assert.equal(statusMarkup(s),'');b.played=[DRONE];assert.match(statusMarkup(s),/SWARM ASCENDANCY ACTIVE/);
 b.ability='full-offensive';b.played=[2,3,4];assert.equal(statusMarkup(s),'');b.played.push(5);assert.match(statusMarkup(s),/FULL OFFENSIVE ACTIVE/);
});
test('Warp World screenshot: 25:12 is a loss, no victory XP; reversed wins and clean sweep count',()=>{
 const s=fixture();s.phase='end';s.winner=1;s.players[0].life=0;s.players[1].life=15;
 s.log=[{round:1,scores:[33,33],damage:[0,0],life:[15,15]},{round:2,scores:[17,24],damage:[7,0],life:[8,15]},{round:3,scores:[25,12],warp:true,damage:[13,0],life:[0,15]}];
 const r=reward(s,'veteran',blank());assert.equal(r.total,83);assert.equal(r.rows.some(x=>x.name==='Round 3 victory'),false);
 s.winner=0;s.players[0].life=15;s.players[1].life=0;s.log=[{round:1,scores:[12,25],warp:true,damage:[0,13],life:[15,2]},{round:2,scores:[20,18],damage:[0,2],life:[15,0]}];s.round=2;
 const win=reward(s,'veteran',blank());assert.ok(win.rows.some(x=>x.name==='Round 2 victory · 2 streak'));assert.ok(win.rows.some(x=>x.name==='Clean Sweep'));
 s.result={...s.log[1],rawDamage:[0,2],blocked:[0,0],abilities:[null,null],details:[{},{}]};
 assert.ok(collect(s,[15,2]).includes('sweep'));
});
test('solo HUD never prints the enemy selected ability and uses generic target pending text',()=>{
 const h=readFileSync('accounts-v070.html','utf8');
 assert.match(h,/\(i===0\?\(name\(p,p\.ability\)/);
 assert.match(h,/pendingAlert\(s\.universalPending\.side===0\?s\.universalPending\.kind:null/);
 assert.match(h,/statusMarkup\(s,\{abilityName:name\}\)/);
 assert.match(h,/delta=\(r\.scores\[0\]-r\.scores\[1\]\)\*\(r\.warp\?-1:1\)/);
});

test('STRATOS player advisor cannot see selected enemy Countermeasure, Shield Breaker or hidden targets',()=>{
 const s=fixture(),b=s.players[1];b.ability='countermeasure';b.target=14;b.pending='shield-breaker';b.hand=[14,13];b.offensiveLength=5;
 const e=publicEnemyForAdvice(s);assert.equal(e.ability,null);assert.equal(e.hand,undefined);assert.equal(e.pending,undefined);assert.equal(e.target,undefined);assert.equal(e.offensiveLength,undefined);
 b.ability='shield-breaker';assert.deepEqual(publicEnemyForAdvice(s),e);
 b.ability='warp-world';assert.equal(publicEnemyForAdvice(s).ability,'warp-world');
 const h=readFileSync('accounts-v070.html','utf8');assert.match(h,/liveAdvice\(\{own:a,enemy:publicEnemyForAdvice\(s\)/);
});
