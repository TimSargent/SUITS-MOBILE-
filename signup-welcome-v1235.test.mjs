import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {humanCard} from './diamonds-collector-v1165.mjs';
import {alienCard} from './battle-cards-v1150.mjs';
import {raceCard} from './crystalline-cards-v1191.mjs';
const source=readFileSync('accounts-v070.html','utf8');
const auth=source.match(/<dialog id="onboarding"[\s\S]*?<\/dialog>/)[0];
const cards=[['Verd',humanCard(12,'Verd','','welcome-card')],['Boffin',humanCard(14,'Boffin','','welcome-card')],['Diamonds',humanCard(13,'Diamonds','','welcome-card')],['Afton Down',humanCard(13,'Afton Down','','welcome-card')],['Alien Collective',alienCard(103,'','welcome-card')],['Crystalline',raceCard(520,'','welcome-card')]];
test('welcome gallery uses the six original standard card art paths and print frames, with no real or demo inventory identity',()=>{
 for(const [faction,markup] of cards){
  const tpl=auth.split('data-preview-faction="'+faction+'"')[1]?.split('</figure>')[0];
  assert.ok(tpl,faction);assert.ok(tpl.includes(markup.match(/<img[^>]+src="([^"]+)"/)[1]),faction);
  assert.match(tpl,/suits-print-frame/);assert.match(tpl,/role="img"/);
  assert.doesNotMatch(tpl,/data-collector-id|data-deck-serial|data-action|collector-foil|<button/);
 }
 assert.equal(auth.match(/data-preview-faction=/g).length,6);
});
test('sign in keeps one original account form and a single set of controls; welcome has no account action',()=>{
 assert.equal(auth.match(/id="onboard-form"/g).length,1);
 for(const id of ['onboard-submit','account-email','account-password','account-switch','account-reset','account-resend','account-email-login']){
  assert.equal(auth.match(new RegExp('id="'+id+'"','g')).length,1,id);
 }
 const header=auth.match(/<header class="welcome-hero"[\s\S]*?<\/header>/)[0];
 assert.doesNotMatch(header,/<button|<input|<form/);assert.match(auth,/Every move matters/);
 assert.match(auth,/Free to play core matches/);assert.match(auth,/2–5 players/);
 assert.match(source,/signup-welcome-v1235\.css\?v=1235/);
});
