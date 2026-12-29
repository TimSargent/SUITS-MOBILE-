import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {introPage} from './first-login-intro-v1220.mjs';
import {createBasicTraining,trainingCoach} from './basic-training-v1220.mjs';
import {LIVE_RULES,quickAnswer} from './supabase/functions/suits-dev-room/rules.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const guide=[
 'After each engagement (except the final one), players normally earn 5 CP, regardless of who wins.',
 'Use CP to activate your equipped abilities, or save it for a future engagement. Abilities purchased now take effect in the next engagement, though some require a preparation choice first. Healing can never restore you above your starting HP.',
 'Each faction has its own unique abilities. Explore the Arsenal to discover them, then experiment in battle to find your strategy.'
];
test('shared CP rules, Academy, Tables, and first-login explanation agree verbatim',()=>{
 for(const [path,pattern] of [
  ['academy-v080.html',/<summary>Command Points[\s\S]*?<\/details>/],
  ['accounts-v070.html',/<details id="rules">[\s\S]*?<\/details>/],
  ['tables-lab.html',/<li><p>After each engagement[\s\S]*?<\/li>/]
 ]){
  const section=read(path).match(pattern)?.[0];assert.ok(section,path);
  const start=section.indexOf('<p>'+guide[0]+'</p>');
  assert.ok(start>=0,path);
  assert.equal(section.slice(start,start+guide.map(p=>'<p>'+p+'</p>').join('').length),guide.map(p=>'<p>'+p+'</p>').join(''),path);
 }
 assert.deepEqual(introPage(4).copy,guide);
});
test('special training, Tables survival, and Crystalline are accurately qualified',()=>{
 const academy=read('academy-v080.html'),tables=read('tables-lab.html');
 assert.match(academy,/Some faction effects can change CP income/);
 assert.match(academy,/guided basic training drill does not award CP/);
 const training=createBasicTraining(); training.stage='refill'; const coach=trainingCoach(training);
 assert.ok(coach.copy.includes(guide[0]));
 assert.match(coach.copy,/This basic drill skips CP/);
 assert.match(tables,/only surviving players continue to the next Command Phase/);
 assert.match(tables,/Crystalline grows retained cards by \+2 each engagement, up to \+6, and can use equipped universal abilities/);
 assert.doesNotMatch(tables,/Crystalline skips CP/);
});
test('Dev Room CP FAQ stays aligned with the player guide',()=>{
 for(const p of guide)assert.ok(LIVE_RULES.includes(p));
 const faq=quickAnswer('How do I earn command points?',{asOf:'2026-12-29'});
 for(const p of guide)assert.ok(faq.includes(p));
 assert.match(faq,/guided basic training drill does not award CP/);
});
