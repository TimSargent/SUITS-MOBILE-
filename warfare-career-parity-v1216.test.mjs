import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reconSelection,reconPayload,roundReview,damageMarkup} from './warfare-career-parity-v1216.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const recon={clock:{stage:'recon'},players:[{hand:[2,13,13]},{handCount:3}],recon:{enemyHand:[7,11,9],canSabotage:true}};
test('Recon requires explicit enemy then own card selection, including valid duplicate rank slots',()=>{
 assert.equal(reconSelection(recon,0,null,0).own,null);
 assert.equal(reconSelection(recon,0,1,null).ready,false);
 assert.equal(reconSelection(recon,0,3,0).ready,false);
 assert.deepEqual(reconPayload(recon,0,1,2),{enemyRank:11,ownRank:13,sabotage:false});
 assert.deepEqual(reconPayload(recon,0,0,0,true),{enemyRank:7,ownRank:2,sabotage:true});
 assert.equal(reconPayload(recon,0,1,1,true),null);
});
test('Recon only uses server-authorized enemy hand, stage and sabotage eligibility',()=>{
 assert.equal(reconPayload({...recon,recon:undefined},0,1,0),null);
 assert.equal(reconPayload({...recon,clock:{stage:'combat'}},0,1,0),null);
 assert.equal(reconPayload({...recon,recon:{...recon.recon,canSabotage:false}},0,1,0,true),null);
 const secondSeat={...recon,players:[{handCount:3},{hand:[2,6,8]}]};
 assert.deepEqual(reconPayload(secondSeat,1,2,1),{enemyRank:9,ownRank:6,sabotage:false});
});
const result={scores:[29,26],life:[9,0],damage:[0,8],blocked:[0,0],details:[{base:27,faction:2,total:29},{base:26,total:26}],abilities:['','']};
test('Debrief flips perspective, reports actual HP drop rather than overkill, and preserves details',()=>{
 let a=roundReview(result,0,[9,3]),b=roundReview(result,1,[9,3]);
 assert.equal(a.title,'Engagement won');assert.equal(b.title,'Engagement lost');assert.deepEqual(a.damage,[0,3]);assert.deepEqual(b.damage,[3,0]);
 const html=b.markup(['<test>','—'],'<p>Detail</p>');
 assert.match(html,/&lt;test&gt;/);assert.match(html,/3 → 0 HP/);assert.match(html,/Why these scores\?/);
 assert.match(html,/<td>26<\/td><td>27<\/td>/);assert.match(html,/<p>Detail<\/p>/);
 assert.match(damageMarkup(3,0,false),/HP LOST/);
 assert.match(damageMarkup(8,0,false,false),/RECORDED DAMAGE/);
 assert.match(roundReview(result,1,null).markup(['—','—']),/recorded damage/);
});
test('Warp World and Double knockout use authoritative result state',()=>{
 assert.equal(roundReview({...result,warp:true},1,[9,3]).title,'Engagement won');
 assert.equal(roundReview({...result,life:[0,0]},0,[3,3]).title,'Double knockout');
});
test('Warfare retains battlefield and shared command footer without blocking network on debrief',()=>{
 const page=read('multiplayer-v100.html');
 assert.match(page,/resolving\?board:/);assert.match(page,/syncResolve\(s,m,old\)/);assert.match(page,/commandFooter\(\{cp:p.cp/);
 assert.match(page,/reconPayload\(m.state,m.me,reconEnemy,reconOwn/);
 assert.doesNotMatch(page,/core-recon-own|core-recon-enemy|core-sabotage/);
 assert.match(page,/data-action="resolve-proceed"/);assert.doesNotMatch(page,/reporting=true/);
 assert.match(page,/warfare-career-parity-v1216.css/);
});
test('Play menu no longer contains Command Center; it remains available in Profile',()=>{
 const menu=read('suits-live-v1180.mjs');assert.doesNotMatch(menu,/panels.play.append\(briefings\)/);
 assert.match(menu,/panels.profile.insertBefore\(briefings,/);assert.match(menu,/mountCommandCenter\(commandHost/);
 assert.match(menu,/daily.onclick/);assert.match(menu,/patchButton.onclick/);
});
