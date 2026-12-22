import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {collectibleIdentity,rankForCard} from './diamonds-collector-v1165.mjs';
import {serializedCardMarkup} from './collection-base-decks-v1188.mjs';
import {printCorners} from './card-print-standard-v1201.mjs';
import {factionEmblem} from './faction-emblems-v1113.mjs';
const factions=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
const sample=(faction,card_position,foil=false,serial=42,extra={})=>{
 const row={faction,card_count:13,card_position,edition:1,serial,owner_user_id:'fixture-owner',foil_positions:foil?[card_position]:[],...extra};
 row.card_id=collectibleIdentity(rankForCard(row),row).cardId;
 return row;
};
const cornerContents=h=>[...h.matchAll(/<span class="suits-print-corner suits-print-(?:top|bottom)">([\s\S]*?)<\/span><\/span>/g)].map(m=>m[1]);
test('all 78 physical First Edition positions use a single mirrored frame, exact owned ID and unchanged art',()=>{
 const ids=new Set();
 for(const f of factions)for(let p=1;p<=13;p++){
  const row=sample(f,p),rank=rankForCard(row),copy=structuredClone(row);
  const h=serializedCardMarkup(rank,f,'select','',row),corners=cornerContents(h);
  ids.add(row.card_id);assert.equal((h.match(/class="suits-print-frame/g)||[]).length,1,f+' '+p);
  assert.equal(corners.length,2,f+' '+p);assert.equal(corners[0],corners[1]);assert.ok(h.includes(factionEmblem(f)));
  assert.ok(h.includes('data-collector-id="'+row.card_id+'"'));assert.ok(h.includes('Nº 00042'));
  assert.ok(h.includes('>'+String(p).padStart(2,'0')+'/13</span>'),f+' '+p);
  assert.ok(existsSync(h.match(/(?:src)="([^"]+\.webp)"/)?.[1]),f+' '+p);
  assert.deepEqual(row,copy);
 }
 assert.equal(ids.size,78);
});
test('authorized standard and foil frame geometry is identical; no counterfeit identity for previews',()=>{
 for(const f of factions)for(let p=1;p<=13;p++){
  const row=sample(f,p),rank=rankForCard(row),foiled=sample(f,p,true);
  assert.deepEqual(cornerContents(serializedCardMarkup(rank,f,'','',row)),cornerContents(serializedCardMarkup(rank,f,'','',foiled)));
  assert.doesNotMatch(serializedCardMarkup(rank,f),/data-collector-id|Nº /);
 }
 const custom=sample('Verd',13,true,1,{art_variant:'joshua-relic'});
 const h=serializedCardMarkup(rankForCard(custom),'Verd','','',custom);
 assert.match(h,/13-relic\.webp/);assert.match(h,/suits-print-legacy-relic/);assert.match(h,/Nº 00001/);assert.equal(cornerContents(h).length,2);
});
test('all active routes load the same typography, opposite corners and serial frame',()=>{
 const css=readFileSync('card-print-standard-v1201.css','utf8');
 assert.match(css,/--suits-index-x:3%;--suits-index-y:3\.5%;--suits-index-width:18%/);
 assert.match(css,/--suits-index-font:max\(13cqw,11px\)/);
 assert.match(css,/--suits-index-min-width:13\.75px/);
 assert.match(css,/font:400 var\(--suits-index-font\)\/1 "Suits Stencil"/);assert.match(css,/\.suits-print-bottom\{[^}]*rotate\(180deg\)/);
 assert.match(css,/--suits-symbol-size:max\(10cqw,7px\)/);
 assert.match(css,/\.suits-print-symbol\{[^}]*width:var\(--suits-symbol-size\);height:var\(--suits-symbol-size\)/);
 assert.match(css,/min-width:var\(--suits-index-min-width\)/);
 for(const route of ['accounts-v070.html','academy-v080.html','multiplayer-v100.html','tables-lab.html','collection-v1165.html','trading-table-v1176.html'])assert.match(readFileSync(route,'utf8'),/card-print-standard-v1201\.css\?v=1201/);
 for(const f of factions)assert.equal(cornerContents(printCorners(10,f)).length,2);
});
