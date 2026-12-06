import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePlayerMetric,answerPlayerMetric} from './supabase/functions/suits-dev-room/player-metric-answers.mjs';
test('recognizes settings and named playtest stats without taking over game rules',()=>{
 assert.deepEqual(parsePlayerMetric('How many players have the music turned off?'),{name:null});
 assert.deepEqual(parsePlayerMetric('Show me Josh’s settings'),{name:'Josh'});
 assert.deepEqual(parsePlayerMetric('How many matches has Josh played?'),{name:'Josh'});
 assert.deepEqual(parsePlayerMetric('Does The Avador have sound effects on?'),{name:'The Avador'});
 assert.equal(parsePlayerMetric('How does Infiltration work?'),null);
});
test('unreported settings are not treated as off and previous results are not invented',()=>{
 const stats={total:10,reported:3,musicOff:1,musicOn:2,sfxOff:0,sfxOn:3,autoDebrief:1,manualDebrief:2};
 assert.match(answerPlayerMetric(stats,null),/7 haven’t yet/);
 assert.match(answerPlayerMetric(stats,null),/Music: 1 off, 2 on/);
 assert.match(answerPlayerMetric(stats,'Somebody'),/No claimed SUITS screen name/);
 assert.match(answerPlayerMetric({player:{name:'Josh',solo:2,wins:1,losses:1,draws:0,pvp:0,pvpWins:0}},'Josh'),/No settings report yet/);
});
