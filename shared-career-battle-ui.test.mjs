import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {commandChoice,commandFooter} from './battle-command-ui.mjs';
import {alienCard} from './battle-cards-v1150.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('shared command options preserve Career and Warfare action contracts',()=>{
 const career=commandChoice({id:'overclock',name:'Overclock',cost:4,desc:'Select a card',selected:true});
 assert.match(career,/data-action="buy:overclock"/);assert.match(career,/4 CP ✓/);
 const warfare=commandChoice({id:'shield',name:'Shield',cost:3,desc:'<unsafe>',action:'select-shop',actionValue:'shield',extraClass:'pvp-choice',disabled:true});
 assert.match(warfare,/data-action="select-shop"/);assert.match(warfare,/data-value="shield"/);assert.match(warfare,/&lt;unsafe&gt;/);assert.match(warfare,/disabled/);
 assert.match(commandFooter({cp:8,choice:{cost:4,name:'Overclock'}}),/Remaining after confirmation: 4 CP/);
 assert.match(commandFooter({cp:5,choice:null}),/Save CP &amp; continue/);
});
test('shared alien unit artwork, labels and swarm indicators',()=>{
 assert.equal(alienCard(2),null);assert.match(alienCard(106,'','swarm-boost'),/7 points/);assert.match(alienCard(108,'','swarm-blocked'),/BLOCKED/);assert.match(alienCard(103),/alien-queen-v1055.webp/);
});
test('active screens share renderers and Tables has no generic command dialog',()=>{
 for(const p of ['./accounts-v070.html','./multiplayer-v100.html','./tables-battlefield.mjs']){const s=read(p);assert.match(s,/battle-command-ui\.mjs/);assert.match(s,/battle-cards-v1150\.mjs/)}
 const t=read('./tables-battlefield.mjs');assert.match(t,/hudHead\(/);assert.match(t,/healthMeter\(/);assert.match(t,/phaseTracker\(/);assert.doesNotMatch(t,/commandDialog/);assert.match(t,/boostRank===null/);assert.match(t,/rank:boostRank/);
 assert.match(read('./tables-lab.html'),/suits-live-v110\.css/);
});
