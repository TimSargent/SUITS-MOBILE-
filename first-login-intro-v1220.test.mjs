import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {introSeen,markIntroSeen,mergeIntroSeen,shouldOpenIntro} from './first-login-intro-state-v1220.mjs';
import {INTRO_COUNT,introPage} from './first-login-intro-v1220.mjs';
const store=()=>{const m=new Map;return{getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}};
const ready=(profile,storage,extra={})=>shouldOpenIntro({profile,storage,ready:true,home:true,...extra});
test('welcome appears after verified main-menu setup, not during recovery or a match',()=>{
 const p={accountUid:'one'},s=store();
 assert.equal(ready(p,s),true);assert.equal(ready(p,s,{ready:false}),false);assert.equal(ready(p,s,{home:false}),false);assert.equal(ready(p,s,{modalOpen:true}),false);assert.equal(ready({},s),false);
});
test('skip or completion is durable and belongs only to the authenticated account',()=>{
 const p={accountUid:'one'},s=store();assert.equal(markIntroSeen(p,s),true);
 assert.equal(ready(p,s),false);assert.equal(ready({accountUid:'one'},s),false);
 assert.equal(ready({accountUid:'two'},s),true);assert.equal(ready(p,s,{explicit:true}),true);
 assert.equal(markIntroSeen({},s),false);
});
test('account cloud flag survives new devices; unknown/other-account flags never transfer',()=>{
 const local={accountUid:'one'},remote={accountUid:'one',introSeenV1:true},s=store();
 mergeIntroSeen(local,remote,'two');assert.equal(introSeen(local,s),false);
 mergeIntroSeen(local,{accountUid:'two',introSeenV1:true},'one');assert.equal(introSeen(local,s),false);
 mergeIntroSeen(local,remote,'one');assert.equal(introSeen(local,s),true);
 mergeIntroSeen(local,{accountUid:'one',introSeenV1:false},'one');assert.equal(introSeen(local,s),true);
 assert.equal(ready({...remote},store()),false);
});
test('storage failure leaves account flag usable and never locks the menu',()=>{
 const s={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}},p={accountUid:'one'};
 assert.equal(ready(p,s),true);markIntroSeen(p,s);assert.equal(ready(p,s),false);
});
test('all eight screens use real public card assets and no inventory or game actions',()=>{
 assert.equal(INTRO_COUNT,8);
 const pages=Array.from({length:INTRO_COUNT},(_,i)=>introPage(i));
 assert.deepEqual(pages.map(p=>p.section),['Collectible card game','Gameplay','Multiplayer','Experience points','Command points','Alloys','Playtest','Feedback']);
 for(const p of pages){
  const markup=p.visual();assert.ok(markup.length>100);
  assert.doesNotMatch(markup,/<button|data-action=|data-collector-id=|data-deck-serial=|owner_user_id/);
  for(const [,asset] of markup.matchAll(/<img src="([^"]+)"/g))assert.ok(readFileSync(asset).length>1000);
 }
 assert.match(pages[2].visual(),/3× standard performance XP/);assert.match(pages[2].visual(),/Coming soon/);
 assert.match(pages[4].visual(),/Fortification[\s\S]*3 CP[\s\S]*Absorb 3 damage/);
 assert.match(pages[5].after,/SUITS is not<br>pay-to-play/);
 assert.match(pages[6].copy.join(' '),/Thank you for being part of the SUITS playtest/);
 assert.match(pages[6].after,/playtesters will receive[\s\S]*Special edition card art[\s\S]*Created by real artists[\s\S]*Exclusive CP abilities[\s\S]*Available only to playtesters/);
 assert.match(pages[7].visual(),/Play[\s\S]*Submit Feedback[\s\S]*CAREER/);
 assert.match(pages[7].copy.join(' '),/Submit Feedback beside the Play heading[\s\S]*Send Feedback/);
});
test('production verifies account readiness before welcome; training returns to home and academy permits replay',()=>{
 const html=readFileSync('accounts-v070.html','utf8'),academy=readFileSync('academy-v080.html','utf8'),api=readFileSync('accounts-v070.mjs','utf8');
 assert.match(html,/dataset.accountView='ready';\$\('home'\)\.inert=false;clearEmailWait\(\);clearRecovery\(\);if\(dialog.open\)dialog.close\(\);showFirstLoginIntro\(\)/);
 assert.match(html,/tutorial=basics&from=intro/);assert.match(html,/introTrainingReturn\?'\.\/accounts-v070.html/);
 assert.match(academy,/intro=1">View introduction/);assert.match(api,/mergeIntroSeen\(p,local,uid\)/);
 assert.match(api,/p\.accountUid!==active/);
 const sql=readFileSync('supabase/migrations/20261223184000_suits_preserve_intro_seen.sql','utf8');
 assert.match(sql,/old\.snapshot->'introSeenV1' = 'true'::jsonb/);
});

test('inline Arsenal is not a blocking modal and genuine modal close retries the welcome',()=>{
 const html=readFileSync('accounts-v070.html','utf8');
 assert.match(html,/<dialog id="ability-store"[^>]* open>/);
 assert.match(html,/try\{return !!document.querySelector\('dialog:modal'\)\}/);
 assert.match(html,/modalOpen:hasBlockingWelcomeDialog\(\)/);
 assert.match(html,/queueMicrotask\(showFirstLoginIntro\)/);
});

test('presentation navigation follows every page and begins training only on the last one',async()=>{
 const {mountFirstLoginIntro}=await import('./first-login-intro-v1220.mjs');
 const el=()=>({hidden:false,textContent:'',innerHTML:'',listeners:{},addEventListener(type,fn){this.listeners[type]=fn},focus(){},querySelector(){return el()},click(){this.listeners.click?.()}});
 const body=el(),track=el(),count=el(),section=el(),next=el(),back=el(),skip=el();
 const nodes={'.intro-body':body,'.intro-track':track,'.intro-count':count,'.intro-section':section,'[data-intro-next]':next,'[data-intro-back]':back,'[data-intro-skip]':skip};
 const dialog={...el(),dataset:{},open:false,querySelector:s=>nodes[s],showModal(){this.open=true},close(){this.open=false}};
 const old=globalThis.document,events=[];
 globalThis.document={activeElement:{isConnected:false}};
 try{
  const welcome=mountFirstLoginIntro({dialog,onFinish:uid=>events.push(['finish',uid]),onTrain:uid=>events.push(['train',uid])});
  assert.equal(welcome.open('pilot'),true);
  for(let i=0;i<INTRO_COUNT;i++){
   assert.equal(count.textContent,(i+1)+' / '+INTRO_COUNT);
   assert.equal(section.textContent,introPage(i).section);
   assert.equal(next.textContent,i===INTRO_COUNT-1?'Begin training':'Continue');
   assert.deepEqual(events,[]);
   if(i===INTRO_COUNT-1){back.click();assert.equal(section.textContent,introPage(i-1).section);next.click();assert.equal(section.textContent,introPage(i).section);}
   next.click();
  }
  assert.deepEqual(events,[['finish','pilot'],['train','pilot']]);assert.equal(dialog.open,false);
  welcome.open('second');skip.click();assert.deepEqual(events.at(-1),['finish','second']);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old}
});
