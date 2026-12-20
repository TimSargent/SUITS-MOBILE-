import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync} from 'node:fs';
import {raceCard,crystallineArtwork} from './crystalline-cards-v1191.mjs';
import {raceCard as original} from './race-card-v1112.mjs';
import {CRYSTAL_DECK,crystal,specialValue,growth,M4,M8,M10,M12} from './new-races-v1109.mjs';
import {collectionRows,collectionCardMarkup} from './collection-base-decks-v1188.mjs';
test('four base faces, correct dynamic value, existing action and growth retained',()=>{
 assert.deepEqual(Object.entries(CRYSTAL_DECK.reduce((m,r)=>(m[specialValue(r)]=(m[specialValue(r)]||0)+1,m),{})),[['7',6],['8',5],['10',1],['12',1]]);
 for(const base of [7,8,10,12])for(let stage=0;stage<4;stage++){
  const rank=crystal(base,stage),art=crystallineArtwork(rank),markup=raceCard(rank,'play:'+rank,'selected');
  assert.equal(art.base,base);assert.match(markup,new RegExp('data-action="play:'+rank+'"'));
  assert.match(markup,new RegExp('crystal-index-top">'+specialValue(rank)+'<'));assert.match(markup,new RegExp('crystal-index-bottom">'+specialValue(rank)+'<'));
  if(growth(rank))assert.ok(markup.includes('GROWTH +'+growth(rank)));
  for(const asset of [art.standard,art.foil,art.animated])assert.ok(existsSync(asset),asset);
  assert.doesNotMatch(markup,/data-collector-id|data-deck-serial|00001/);
 }
 for(const rank of [M4,M8,M10,M12,crystal(4),crystal(6)])assert.equal(raceCard(rank),original(rank));
});
test('catalogue keeps all 13 slots, separate from actual inventory, with no spoofed serials',()=>{
 const rows=collectionRows([]).filter(r=>r.faction==='Crystalline');
 assert.equal(rows.length,13);assert.equal(rows.every(r=>r.kind==='base'&&r.finish==='standard'),true);
 for(const r of rows){const m=collectionCardMarkup(r);assert.ok(m.includes('crystal-position">'+String(r.position).padStart(2,'0')+'/13'));assert.doesNotMatch(m,/data-collector-id|data-deck-serial/)}
});
test('every active mode uses the shared Crystalline renderer and CSS; foil only in inspector',()=>{
 for(const path of ['accounts-v070.html','multiplayer-v100.html','tables-battlefield.mjs','collection-base-decks-v1188.mjs'])assert.match(readFileSync(path,'utf8'),/crystalline-cards-v1191\.mjs/);
 for(const path of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html','collection-v1165.html'])assert.match(readFileSync(path,'utf8'),/crystalline-cards-v1191\.css/);
 const inspector=readFileSync('card-inspector-v1167.mjs','utf8');
 assert.match(inspector,/Preview foil/);assert.match(inspector,/surfaceMotion\(\)\?art\.animated:art\.foil/);assert.match(inspector,/setCrystalFoil\(false\)/);
});
