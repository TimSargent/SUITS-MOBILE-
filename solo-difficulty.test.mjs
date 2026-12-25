import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const html = readFileSync(new URL('./accounts-v070.html', import.meta.url), 'utf8');

test('Solo offers Recruit, Veteran and STRATOS with Recruit initially selected', () => {
  const select = html.match(/<select id="style"[^>]*>(.*?)<\/select>/s)[1];
  const options = [...select.matchAll(/<option value="([^"]+)"( selected)?>([^<]+)<\/option>/g)];
  assert.deepEqual(options.map(([,value,selected,label]) => [value, !!selected, label]), [
    ['recruit', true, 'Recruit'],
    ['veteran', false, 'Veteran'],
    ['overpowered', false, 'STRATOS'],
  ]);
});

test('Both solo menus reset to Recruit but preserving a setup keeps the choice', () => {
  const configure = html.match(/function selectMatchSetup\(m,preserve=false\)\{[\s\S]*?\n\}/)[0];
  const els = Object.fromEntries(['e','style','alien-tier','hp','mode','f','setup','setup-title','setup-intro','career-slot','competitive-slot'].map(id => [id,{value:'',append() {}}]));
  const ctx = { $: id => els[id], profile: {wins: 0}, randomEnemy: 'Random',
    factions: ['Diamonds'], ALIEN:'Alien Collective', PREDATOR:'Predator',
    mostPlayedFaction: () => 'Diamonds', syncOpponentOptions() {}, decks:{active:{faction:'Diamonds'}},paintDeck() {},
    secondChanceProgress: () => 0, SECOND_CHANCE_MATCHES: 15 };
  runInNewContext(configure, ctx);
  for (const mode of ['career', 'competitive']) {
    for (const wins of [0, 100]) {
      ctx.profile.wins = wins;
      els.style.value = 'overpowered';
      els['alien-tier'].value='extinction';
      ctx.selectMatchSetup(mode);
      assert.equal(els.style.value, 'recruit');
      assert.equal(els['alien-tier'].value,'scout');assert.equal(els.f.value,'Diamonds');assert.equal(els.mode.value,mode);
      els.style.value = 'veteran';
      els['alien-tier'].value='invasion';
      ctx.selectMatchSetup(mode, true);
      assert.equal(els.style.value, 'veteran');
      assert.equal(els['alien-tier'].value,'invasion');
    }
  }
});

test('Scout is selected by default and unknown quick-match difficulty falls back to Recruit',()=>{
  assert.ok(html.includes('<select id="alien-tier"><option value="scout" selected>'));
  assert.ok(html.includes("includes(last.difficulty)?last.difficulty:'recruit'"));
});
