import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {statusRecapMarkup,statusRowsMarkup} from './combat-status-v1206.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('result CP recap retains all public effects without recreating the pinned status rail',()=>{
 const rows=[{id:'warp-world',state:'resolved',title:'WARP WORLD RESOLVED',detail:'LOWEST SCORE WINS'},{id:'boomerang',actor:1,side:1,state:'resolved',title:'ENEMY BOOMERANG ACTIVATED',detail:'<card> returned'},{id:'regen',side:0,state:'resolved',title:'REGENERATION',detail:'+2 HP'}];
 const html=statusRecapMarkup(rows,{opponentName:()=>'<Josh>'});
 assert.match(html,/^<details class="cp-status-recap">/);
 assert.match(html,/WARP WORLD RESOLVED/);assert.match(html,/&lt;Josh&gt; · BOOMERANG/);assert.match(html,/&lt;card&gt; returned/);
 assert.match(html,/REGENERATION/);assert.doesNotMatch(html,/cp-status-rail|warp-banner/);
 assert.equal(statusRecapMarkup([]),'');assert.equal(statusRecapMarkup(undefined),'');
 assert.match(statusRowsMarkup(rows),/cp-status-stack/);
});
test('each battle renderer separates live CP effects from final results',()=>{
 const solo=read('accounts-v070.html'),pvp=read('multiplayer-v100.html'),tables=read('tables-battlefield.mjs');
 assert.match(solo,/!fx&&s.phase==='end'\?'':statusMarkup/);assert.match(solo,/statusMarkup\(s,\{recap:true\}\)/);
 assert.match(pvp,/s.phase==='end'&&!resolving\?'':Array.isArray\(s.cpStatuses\)/);assert.match(pvp,/statusRecapMarkup\(s.cpStatuses\)/);
 assert.match(tables,/m.phase!=='finished'&&Array.isArray\(m.cpStatuses\)/);assert.match(tables,/statusRecapMarkup\(m.cpStatuses/);
});
test('medals use the engagement scoring divider and Academy has independent lesson scrolling',()=>{
 const solo=read('accounts-v070.html'),css=read('combat-action-feed-v1205.css'),academy=read('academy-v080.html');
 assert.match(solo,/You · Enemy<\/div>'\+medalMarkup\(roundMedals,true\)/);
 assert.doesNotMatch(solo,/\+body\+\(fx\?medalMarkup/);
 assert.match(css,/\.fx-score>\.medal-toast\{\s*position:static/);
 assert.match(academy,/training-active #lesson \.arena \.cards:last-child\{position:static/);
});
