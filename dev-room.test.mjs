import assert from 'node:assert/strict';
import test from 'node:test';
import { quickAnswer } from './supabase/functions/suits-dev-room/rules.mjs';

const snapshot={asOf:'2026-12-04T00:00:00Z',verifiedAccounts:7,claimedNames:6,soloMatches:224,soloLast7Days:72,multiplayerResults:4,multiplayerForfeits:1,smallStraightAwards:8,smallStraightRoundWins:5,
 founders:[{name:'Josh',soloMatches:138,multiplayerResults:3}]};
test('quick mode separates signup totals from presence and score from the number of hands',()=>{
 assert.match(quickAnswer('How many players?',snapshot),/7 verified accounts and 6 claimed/);
 assert.match(quickAnswer('Did anyone win a round with 2–3–4?',snapshot),/8 Small Straight awards. 5 of those scored higher/);
 assert.match(quickAnswer('Is the Small Straight in Ranked?',snapshot),/not Ranked/);
});
test('quick mode reports founder results separately from site totals',()=>{
 assert.match(quickAnswer('How many matches has Josh played?',snapshot),/Josh: 138 recorded solo matches and 3/);
 assert.match(quickAnswer('How many matches?',snapshot),/224 recorded solo matches/);
 assert.match(quickAnswer('Who is the mayor?',snapshot),/AI chat is not connected/);
});

test('Dev Room distinguishes Predator rules from recorded games played as Predator',()=>{
 const s={asOf:'2026-12-05T00:00:00Z',soloByFaction:[{faction:'Predator',matches:5,wins:3}]};
 assert.match(quickAnswer('How do Predator cards work?',s),/Deploy two cards/);
 assert.match(quickAnswer('How many Predator matches have been played?',s),/5 recorded solo matches played as Predator, with 3 wins/);
});
