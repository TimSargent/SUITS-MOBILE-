import test from 'node:test';
import assert from 'node:assert/strict';
import * as solo from './engine-v1075.mjs';
import * as pvp from './supabase/functions/suits-pvp/engine.mjs';
import {beginTrace,soloReceipt,trace} from './match-replay-v1075.mjs';
import {cleanReplay,handleReplay} from './supabase/functions/suits-dev-room/replays.mjs';
import {mostPlayedFaction} from './career-default-v1075.mjs';

for(const [name,engine] of [['Solo',solo],['PvP',pvp]])test(name+' traces only committed plays and the real scoreboard',()=>{
 const rng=()=>.2;
 const s=engine.start(['Diamonds','Verd'],{life:1},rng);
 s.players[0].hand=[8,10,14,4,5];s.players[1].hand=[2,4,3,5,6];
 beginTrace(s,'1.0.75');
 assert.equal(engine.play(s,1,14),false);
 const plan=[[8,10,14],[2,4,3]];
 while(s.phase==='play')assert.ok(engine.play(s,s.turn,plan[s.turn].shift(),rng));
 const log=s.trace.events;
 assert.deepEqual(log.filter(x=>x.kind==='deploy').map(x=>x.rank),[8,2,10,4,14,3]);
 assert.equal(log.filter(x=>x.kind==='deploy').length,6);
 assert.deepEqual(log.at(-1).hp,s.players.map(p=>p.life));
 assert.equal(log.at(-1).kind,'match-end');
 assert.equal(log.some(x=>Object.hasOwn(x,'hand')||Object.hasOwn(x,'deck')),false);
 const record=cleanReplay(soloReceipt(s,'id','career','recruit'));
 assert.deepEqual(record.rounds[0].scores,s.log[0].scores);
 assert.equal(record.mode,'practice');
 assert.ok(record.events.every(x=>x.ms>=0));
});
test('replay allowlist never forwards private data or unbounded raw inputs',()=>{
 const r=cleanReplay({mode:'career',winner:0,email:'not allowed',player:{hand:[2,14]},surface:'iPhone',
   events:[{kind:'purchase',round:2,side:0,ability:'assassin',hand:[13],rank:13},{kind:'deploy',round:2,side:1,rank:213},
     ...Array.from({length:185},()=>({kind:'background',round:2}))],
   rounds:[{round:1,base:6,details:[{signature:{id:'spore-bloom'},base:20},{base:7}],cards:[[14],[8]],secret:[11]}]});
 assert.equal(r.email,undefined);
 assert.equal(r.player,undefined);
 assert.equal(r.events[0].hand,undefined);
 assert.equal(r.events[0].rank,null);
 assert.equal(r.events[1].rank,213);
 assert.equal(r.events.length,160);
 assert.equal(r.rounds[0].secret,undefined);
 assert.deepEqual(cleanReplay(r),r);
});
test('verified submission is validated before calling the ownership-checked report RPC',async()=>{
 const calls=[];
 const rpc=async(...args)=>{calls.push(args);return null;};
 const reply=(data,status=200)=>({data,status});
 const row={action:'flagReplay',kind:'pvp',key:'33333333-3333-3333-3333-333333333333',category:'audio',note:'No debrief clip',version:'1.0.75'};
 assert.equal((await handleReplay({...row,key:'bad'},'player',rpc,reply)).status,400);
 assert.equal(calls.length,0);
 assert.equal((await handleReplay(row,'player',rpc,reply)).status,404);
 assert.equal(calls[0][0],'flag_replay');
 assert.equal(calls[0][1],'player');
});
test('Career defaults to most played, breaks ties by recency, and ignores unplayable factions',()=>{
 const options=['Diamonds','Verd','Boffin',solo.ALIEN];
 assert.equal(mostPlayedFaction({},options),'Diamonds');
 const p={factions:{Verd:{wins:2,losses:2},Boffin:{wins:3,draws:1},Alien:{wins:99}},
 history:[{faction:'Verd',outcome:'draw'},{faction:'Boffin',outcome:'win'}]};
 assert.equal(mostPlayedFaction(p,options),'Boffin');
 assert.equal(mostPlayedFaction({factions:{[solo.ALIEN]:{losses:7}}},options),solo.ALIEN);
});
