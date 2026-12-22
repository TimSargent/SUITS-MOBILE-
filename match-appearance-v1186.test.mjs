import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMatchAppearance} from './match-appearance-v1186.mjs';
import {humanCard} from './diamonds-collector-v1165.mjs';
const tick=()=>new Promise(r=>setImmediate(r));
const view={id:'a',version:1,round:2};
const own={faction:'Diamonds',edition:1,serial:2,card_count:13,owner_user_id:'self',card_position:13};
const enemy={...own,owner_user_id:'opponent',serial:9,foil_positions:[13],card_id:'DIA-01-00009-13'};
test('only the matching server-revealed slot receives the actual serialized opponent finish',async()=>{
 let calls=0,changes=0;
 const c=createMatchAppearance({revealedMatchCollectibles:async(mode,id)=>{calls++;assert.equal(mode,'warfare');assert.equal(id,'a');return {version:1,round:2,slots:[{seat:'other',slot:0,rank:13,appearance:enemy}]}}},'warfare');
 c.refresh(view,()=>changes++);c.refresh(view,()=>changes++);await tick();
 assert.equal(calls,1);assert.equal(changes,1);
 const a=c.get(view,'other',0,13);
 assert.equal(a,enemy);assert.match(humanCard(13,'Diamonds','','',a),/collector-foil-13/);assert.match(humanCard(13,'Diamonds','','',a),/DIA-01-00009-13/);
 assert.equal(c.get(view,'self',0,13),null);assert.equal(c.get(view,'other',1,13),null);assert.equal(c.get(view,'other',0,12),null);
 assert.equal(c.get({...view,round:3},'other',0,13),null);
 assert.equal(c.get({...view,version:2,strict:true},'other',0,13),null);
});
test('late responses cannot leak appearance across matches or rounds',async()=>{
 let resolveA,resolveB;
 const c=createMatchAppearance({revealedMatchCollectibles:(mode,id)=>new Promise(r=>id==='a'?resolveA=r:resolveB=r)},'tables');
 c.refresh(view);c.refresh({...view,id:'b'});resolveA({version:1,round:2,slots:[{seat:'other',slot:0,rank:13,appearance:enemy}]});await tick();
 assert.equal(c.get({...view,id:'b'},'other',0,13),null);
 resolveB({version:2,round:2,slots:[]});await tick();c.reset();
 assert.equal(c.get({...view,id:'b'},'other',0,13),null);
});
test('all older Diamond and Verd glyphs gain official-font overlays without replacing face imagery or IDs',()=>{
 for(const rank of [2,3,4,5,6,7,8,9,10,11,12,13]){
  const markup=humanCard(rank,'Diamonds','','',{...own,card_position:rank});
  assert.match(markup,/suits-print-top/);assert.match(markup,/suits-print-bottom/);assert.match(markup,new RegExp('/'+rank+'\\.webp'));
 }
 assert.match(humanCard(14,'Diamonds'),/suits-print-top/);
 assert.match(humanCard(11,'Afton Down'),/suits-print-top/);
 const josh={...own,faction:'Verd',serial:1,art_variant:'joshua-relic',foil_positions:[13]};
 assert.match(humanCard(13,'Verd','','',josh),/suits-print-legacy-relic/);
 const css=readFileSync('card-print-standard-v1201.css','utf8');
 assert.match(css,/suits-print-corner[\s\S]*font:400 var\(--suits-index-font\)\/1 "Suits Stencil"/);
 assert.match(css,/--suits-index-font:max\(13cqw,11px\)/);
 assert.match(css,/suits-print-bottom\{[^}]*rotate\(180deg\)/);
 assert.match(humanCard(6,"Verd","","",{...josh,card_position:6,foil_positions:[]}),/suits-print-legacy-plain/);
 assert.match(readFileSync('tables-battlefield.css','utf8'),/\.table-slot\{aspect-ratio:18\/25\}/);
});
test('public appearance is separate from private inventory and deployment recording',()=>{
 const pvp=readFileSync('multiplayer-v100.html','utf8'),tables=readFileSync('tables-battlefield.mjs','utf8');
 assert.match(pvp,/publicAppearance\.get\(/);assert.match(tables,/publicAppearance\?\.get\(/);
 assert.match(pvp,/cardInspector\.refresh[^\n]*privateTest\?null:matchCards/);
 assert.match(tables,/cardInspector\.refresh[^\n]*diamondDeck/);
 const sql=readFileSync('supabase/migrations/20261219192559_suits_revealed_match_appearance_v1186.sql','utf8');
 assert.match(sql,/viewer in\(m\.p1,m\.p2\)/);
 assert.match(sql,/jsonb_array_elements\(seat->'played'\)/);
 assert.doesNotMatch(sql,/seat->'hand'|seat->'deck'/);
 assert.match(sql,/security invoker/);
});
