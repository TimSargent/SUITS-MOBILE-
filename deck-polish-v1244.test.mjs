import test from 'node:test';
import assert from 'node:assert/strict';
import {deckModeNotice} from './deck-loadout-ui-v1156.mjs';
import {catalog,modeAbilities,DECK_FACTIONS} from './deck-loadouts-v1156.mjs';
import {deckInspectionRanks} from './deck-inspection-v1171.mjs';
import {readFileSync} from 'node:fs';
test('mode warnings reflect actual supported abilities without changing saved decks',()=>{
 for(const f of DECK_FACTIONS)for(const mode of ['solo','warfare','tables']){
  const d={faction:f,abilities:catalog(f).map(a=>a.id)},copy=structuredClone(d);
  const expected=modeAbilities(d,mode);const m=deckModeNotice(d,mode);
  assert.equal(!!m,expected.length!==d.abilities.length);
  if(m)assert.ok(m.includes(expected.length+' of '+d.abilities.length));
  assert.deepEqual(d,copy);assert.equal(deckInspectionRanks(f).length,13);
 }
});
test('solo, Warfare and Tables attach the shared warning and new cache keys',()=>{
 for(const [name,matcher] of [['accounts-v070.html',/soloDeckSelect\.select,soloDeckSelect\.notice/],['multiplayer-v100.html',/lobbyDeckPicker\.select,lobbyDeckPicker\.notice/],['tables-lab.html',/pick\.select\),pick\.notice/]]){
  const src=readFileSync(name,'utf8');assert.match(src,matcher);assert.match(src,/deck-loadout-ui-v1156\.mjs\?v=1244/);assert.match(src,/deck-loadout-v1156\.css\?v=1244/);
 }
});
