import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {WELCOME_FACTIONS,WELCOME_ROTATION_MS,nextWelcomeIndex,welcomePair} from './welcome-showcase-v1238.mjs';
import {DECK_FACTIONS} from './deck-loadouts-v1156.mjs';
import {PREDATOR} from './predator-v1043.mjs';
import {MIMICS} from './new-races-v1109.mjs';

test('welcome showcase includes every current and development faction exactly once, in a repeating eight-second rotation',()=>{
 const ids=WELCOME_FACTIONS.map(x=>x.faction);
 assert.equal(WELCOME_ROTATION_MS,8000);
 assert.deepEqual(new Set(ids),new Set([...DECK_FACTIONS,PREDATOR,MIMICS]));
 assert.equal(ids.length,new Set(ids).size);
 let i=0;const seen=[];for(let n=0;n<ids.length;n++){seen.push(ids[i]);i=nextWelcomeIndex(i)}
 assert.deepEqual(seen,ids);assert.equal(i,0);
 assert.deepEqual(WELCOME_FACTIONS.filter(x=>x.preview).map(x=>x.faction),[PREDATOR,MIMICS]);
});
test('all sixteen card faces use current public art or existing base card designs, with no ownership identity or interactions',()=>{
 for(const item of WELCOME_FACTIONS){
  const pair=welcomePair(item);
  assert.equal(pair.length,2,item.faction);
  for(const markup of pair){
   assert.ok(markup.length>30);
   assert.doesNotMatch(markup,/data-collector-id=|data-deck-serial=|data-action=|joshua-relic|13-relic|<button/i,item.faction);
   for(const [,src] of markup.matchAll(/\bsrc="([^"]+)"/g))assert.ok(existsSync(src),src);
  }
 }
});
test('welcome buttons route to original registration and login only; fresh sessions are the only welcome entry',()=>{
 const s=readFileSync('accounts-v070.html','utf8');
 assert.match(s,/data-welcome-mode="register"/);assert.match(s,/data-welcome-mode="email-login"/);
 assert.match(s,/if\(!window\.suitsWelcome\?\.show\(\)\)openOnboarding\(\)/);
 assert.match(s,/if\(lastEmailRequest\.address&&lastEmailRequest\.kind\)\{email\.value=lastEmailRequest\.address;mode\(pendingMailMode\(\)\);openOnboarding\(\)/);
 assert.match(s,/async function enter\(name,local,verifiedUser\)\{fromWelcome=false;welcome\?\.hide\(\);let p=await syncCloud\.restore/);
 assert.match(s,/passwordControls\.clear\(\);email\.value='';input\.value='';code\.value=''/);
});
