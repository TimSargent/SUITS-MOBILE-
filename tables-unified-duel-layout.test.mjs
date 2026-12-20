import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('two-player Tables uses Career arena and shared layout renderer',()=>{
 const s=read('./tables-battlefield.mjs');
 assert.match(s,/table-layout duel-layout/);
 assert.match(s,/panel arena v11-zoned/);
 assert.match(s,/layoutBattle\(duel\)/);
 assert.match(s,/enemyZone\.append\(b\.field\)/);
 assert.match(s,/ownZone\.append\(a\.field\)/);
 assert.match(s,/duel\.prepend\(b\.meta\)/);
 assert.match(s,/duel\.insertBefore\(duelArena,a\.meta\)/);
 assert.match(s,/showOpp\.length===1/);
 assert.match(s,/seat\.node\.append\(seat\.field,seat\.meta\)/);
 assert.match(s,/timer\.parentElement!==duelClock/);
 assert.match(read('./tables-lab.html'),/tables-battlefield\.mjs\?v=\d+/);
 assert.match(read('./tables-battlefield.css'),/grid-template-areas:'head' 'phase' 'stages' 'duel-clock' 'fog' 'duel' 'actions'/);
});
test('public table HUD adds counts but not private ranks',()=>{
 const s=read('./supabase/functions/suits-pvp/tables-engine.mjs');
 const start=s.indexOf('players:s.players.map(p=>({id:p.id,faction:p.faction');
 assert.ok(start>=0);
 const projection=s.slice(start,s.indexOf('ownHand:',start));
 assert.match(projection,/handCount:p\.hand\.length/);
 assert.match(projection,/deckCount:p\.deck\.length/);
 assert.match(projection,/discardCount:p\.spent\.length/);
 assert.doesNotMatch(projection,/hand:\[\.\.\.p\.hand\]|deck:\[\.\.\.p\.deck\]/);
});

test('combat alerts are passed into every duel render and fog cannot block the combat clock',()=>{
 const src=read('./tables-battlefield.mjs');assert.match(src,/function placeBattle\(s,showOpp,alerts\)/);assert.match(src,/placeBattle\(s,showOpp,alerts\);/);assert.doesNotMatch(src,/fogDialog\.showModal|fogDialog/);assert.match(src,/fog\.setAttribute\('role','status'\)/);
 const lobby=read('./tables-lab.html');assert.match(lobby,/function syncLobbyFaction\(\)/);assert.match(lobby,/seat.ready\|\|!faction\|\|seat.faction===faction/);assert.match(lobby,/table-ready-count/);assert.match(lobby,/TABLES_UI_BUILD!=='1.1.94'/);
});
