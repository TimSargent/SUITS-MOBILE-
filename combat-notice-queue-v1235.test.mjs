import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombatNoticeQueue,CLARITY_REVEAL_MS,CLARITY_READ_MS} from './combat-notice-queue-v1235.mjs';
import {createActionQueue} from './combat-action-feed-v1205.mjs';
const notice=(key,coalesce)=>({key,title:key,coalesce});
function harness(motion=()=>true){
 let t=0,id=0;const work=new Map(),events=[];
 const queue=createCombatNoticeQueue({motion,now:()=>t,change:(item,animate)=>events.push([t,item?.key,animate]),schedule:(fn,ms)=>{work.set(++id,{fn,at:t+ms});return id},cancel:i=>work.delete(i)});
 const advance=ms=>{const end=t+ms;while(true){const next=[...work].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;work.delete(next[0]);t=next[1].at;next[1].fn()}t=end};
 queue.reset('match:1');return {queue,advance,events,work};
}
test('fast alternating plays preserve the full reveal and reading interval, coalesce only pending faction increments',()=>{
 const {queue:q,advance,events}=harness();
 q.enqueue(notice('Boffin +1','bonus:own'));advance(200);
 q.enqueue(notice('Queen activated'));q.enqueue(notice('Boffin +2','bonus:own'));q.enqueue(notice('Boffin +3','bonus:own'));
 q.enqueue(notice('Drone swarm activated'));q.enqueue(notice('Queen activated'));
 assert.equal(q.active.key,'Boffin +1');assert.deepEqual(q.pending.map(x=>x.key),['Queen activated','Boffin +3','Drone swarm activated']);
 advance(CLARITY_REVEAL_MS+CLARITY_READ_MS-201);assert.equal(q.active.key,'Boffin +1');
 advance(1);assert.equal(q.active.key,'Queen activated');
 advance(2700);assert.equal(q.active.key,'Boffin +3');
 advance(2700);assert.equal(q.active.key,'Drone swarm activated');assert.equal(q.pending.length,0);
 assert.deepEqual(events.filter(x=>x[2]).map(x=>x[1]),['Boffin +1','Queen activated','Boffin +3','Drone swarm activated']);
});
test('manual faction inspect is immediate, interrupted unread notices return, dismiss advances, scope clears timers',()=>{
 const {queue:q,advance,work}=harness();q.enqueue(notice('CP effect'));advance(400);q.inspect(notice('inspect:Verd'));assert.equal(q.active.manual,true);assert.equal(q.pending[0].key,'CP effect');q.dismiss();assert.equal(q.active.key,'CP effect');q.enqueue(notice('next'));q.reset('match:2');advance(10000);assert.equal(q.active,null);assert.equal(q.pending.length,0);assert.equal(work.size,0);
});
test('round banner pauses presentation only; reduced motion and new round remain instant',()=>{
 const {queue:q,advance}=harness(()=>false);q.block(true);q.enqueue(notice('intro'));advance(3000);assert.equal(q.active,null);q.block(false);assert.equal(q.active.key,'intro');q.enqueue(notice('effect'));advance(CLARITY_READ_MS);assert.equal(q.active.key,'effect');q.reset('match:3');q.enqueue(notice('next round'));assert.equal(q.active.key,'next round');
});
test('all public CP action stories publish to the same lane after a repaint, without a separate overlay',()=>{
 const tasks=[],published=[];let mounted=false;
 const q=createActionQueue({publish:(scope,story)=>published.push([scope,story.kind]),mount:()=>{mounted=true},schedule:fn=>{tasks.push(fn);return tasks.length},unschedule:()=>{}});
 q.block('match:1',true);q.enqueue('match:1',[{kind:'queen'},{kind:'drone-swarm'},{kind:'warp-world'},{kind:'reverse'}]);assert.deepEqual(published,[]);
 q.block('match:1',false);while(tasks.length)tasks.shift()();
 assert.deepEqual(published.map(x=>x[1]),['queen','drone-swarm','warp-world','reverse']);assert.equal(mounted,false);
 q.clear();
});
