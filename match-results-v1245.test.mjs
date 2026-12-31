import test from 'node:test';
import assert from 'node:assert/strict';
import {resultHero,resultSeats,resultDisclosure,resultProgress,resultLevel,onlineRewardMarkup} from './match-results-v1245.mjs';
import {FACTION_XP} from './faction-progression-v1221.mjs';
const profile=(f,xp,accountXp=xp)=>({progression:{factionXp:{[f]:xp},accountXp}});
for(const f of Object.keys(FACTION_XP))test(f+' confirmed mastery and unlock state',()=>{
 assert.equal(resultProgress(null,f),'');
 const before=profile(f,0),after=profile(f,10000);
 assert.match(resultProgress(before,f),/mastery/);
 assert.match(resultProgress(after,f,before),/Newly unlocked/);
 assert.doesNotMatch(resultProgress(after,f,after),/Newly unlocked/);
});
test('unconfirmed progression has no unlocks; zero XP receipt remains distinct from unavailable',()=>{
 assert.equal(resultProgress({xp:10000},'Diamonds'),'');
 assert.match(onlineRewardMarkup(null),/not yet recorded/);
 assert.match(onlineRewardMarkup(0),/\+0 XP/);
 assert.match(onlineRewardMarkup(150),/\+150 XP/);
 assert.match(resultLevel(200),/Level/);
});
test('safe results markup and expandable details',()=>{
 assert.match(resultHero('<Victory>','win','<&','Career'),/&lt;Victory&gt;/);
 assert.match(resultSeats([{faction:'<f>',name:'<script>',color:'red;bad',hp:-4}]),/&lt;script&gt;/);
 assert.match(resultSeats(Array.from({length:5},(_,i)=>({faction:'Diamonds',name:'Player '+i,color:'#123456',hp:i}))),/result-many/);
 assert.doesNotMatch(resultDisclosure('history','History','contents'),/<details[^>]*\bopen\b/);
});
