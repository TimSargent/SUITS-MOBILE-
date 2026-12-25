import test from 'node:test';
import assert from 'node:assert/strict';
import {createActionFeed} from './combat-action-feed-v1205.mjs';
import {createPhaseClock} from './phase-clock-v1103.mjs';
import {start,standardRules,chooseUniversal,chooseReaction,label} from './suits-core.mjs';
import {beginTrace,trace} from './match-replay-v1075.mjs';
const fixture=()=>start(['Boffin','Verd'],{...standardRules(),universal:true,combatReactions:true,life:100,deckAbilities:[null,null]},()=>.3);
test('Warp World is the first story, announced before combat; actual CP and no hidden ranks',()=>{
 const s=fixture();s.round=3;s.phase='prepare';
 s.players[0].ability='advanced';s.players[1].ability='warp-world';
 s.players[1].hand=[14,13,12];s.players[1].target=14;
 beginTrace(s,'test');trace(s,'purchase',1,{ability:'warp-world',cost:6});
 const feed=createActionFeed({label});let stories=feed(s);
 assert.equal(stories[0].kind,'warp-world');assert.equal(stories[0].cost,6);
 assert.equal(stories[0].title,'Enemy Warp World activated');assert.equal(stories[0].result,'LOWEST TOTAL SCORE WINS');
 assert.equal(stories.length,1); // selection alone is not an activation
 assert.ok(!JSON.stringify(stories).includes('14'));assert.deepEqual(feed(s),[]);
 s.phase='play';assert.deepEqual(feed(s),[]);
 s.round++;assert.equal(feed(s)[0].kind,'warp-world');
});
test('both factions selecting Warp World yields a single explicit warning',()=>{
 const s=fixture();s.phase='prepare';s.players.forEach(p=>p.ability='warp-world');
 const [x,...rest]=createActionFeed()(s);assert.match(x.title,/Both players/);assert.equal(rest.length,0);
});
test('Boomerang reports the actual card return before a Ghost reaction',()=>{
 const s=fixture();s.phase='play';s.round=3;s.turn=1;s.leader=1;
 Object.assign(s.players[0],{cp:4,played:[14,6,5],hand:[4,3],discard:[],deck:[]});
 Object.assign(s.players[1],{cp:4,played:[13,7,2],hand:[8,9],discard:[],deck:[],ability:'boomerang'});
 s.universalPending={side:1,kind:'boomerang'};
 const feed=createActionFeed({label});feed(s);
 assert.ok(chooseUniversal(s,1,null,0));assert.equal(s.reactionPending.side,0);
 const [x]=feed(s);assert.equal(x.title,'Enemy Boomerang activated');assert.match(x.detail,/Your A returned to hand/);
 assert.equal(x.result,'A different card must be deployed.');assert.deepEqual(feed(s),[]);
 assert.ok(chooseReaction(s,0,'ghost'));assert.ok(!feed(s).some(e=>e.kind==='ghost')); // dedicated reaction scene
});
test('Recon reveals only discarded cards; Second Chance follows without duplicate Recon',()=>{
 const s=fixture();s.phase='prepare';s.players[0].ability='advanced';let feed=createActionFeed({label});feed(s);
 s.reconLog=[{side:0,ownRank:2,opposingRank:10,recovered:false}];s.players[0].sabotageArmed=true;
 let scenes=feed(s);assert.deepEqual(scenes.map(x=>x.kind),['advanced-recon']);
 s.reconLog[0].recovered=true;scenes=feed(s);assert.equal(scenes.length,1);assert.equal(scenes[0].title,'Enemy Second Chance activated');
 s.sabotageLog=[{actor:0,target:1,rank:3,cost:2}];scenes=feed(s);
 assert.equal(scenes[0].title,'Your Systems Sabotage activated');assert.match(scenes[0].detail,/Enemy 3 was sacrificed/);assert.equal(scenes[0].result,'Removed · no replacement');
});
test('No false activation or duplicate for empty state, missed target, shield break and refund',()=>{
 const s=fixture(),feed=createActionFeed();assert.deepEqual(feed(s),[]);
 s.phase='play';s.universalEvents=[{kind:'boomerang',side:1,miss:true},{kind:'shield-breaker',side:0,target:1,rank:8,before:8,after:4}];
 s.sabotageLog=[{actor:1,target:0,refunded:true,cost:2}];
 const stories=feed(s);assert.match(stories[0].title,/no target/);assert.match(stories[1].result,/8 → 4/);assert.equal(stories[2].result,'2 CP returned');assert.deepEqual(feed(s),[]);
});
test('explicit phase-clock pause/resume preserves the player’s remaining time',()=>{
 let now=0;const clock=createPhaseClock(()=>now);clock.sync('combat','combat',60);now=17000;
 clock.activity();clock.pause();now=86000;assert.equal(clock.seconds(),43);assert.equal(clock.expired(),false);
 clock.resume();assert.equal(clock.seconds(),43);assert.equal(clock.participated(),true);now+=43000;assert.equal(clock.expired(),true);
 clock.clear();assert.equal(clock.active(),false);
});

test('informational announcement is buttonless, automatically dismissed, and cancellable',async()=>{
 const {mountAbilityAction}=await import('./combat-action-feed-v1205.mjs');
 class Element{
  constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.handlers={};this.attributes={}}
  append(e){e.parent=this;this.children.push(e)}
  remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}
  setAttribute(key,v){this.attributes[key]=v}
  addEventListener(key,fn){this.handlers[key]=fn}
 }
 const doc={body:new Element('body'),createElement:tag=>new Element(tag)};
 let callbacks=0;
 const cancel=mountAbilityAction({side:1,kind:'warp-world',title:'Enemy Warp World activated',detail:'Reversed scoring.',result:'LOWEST TOTAL SCORE WINS',cost:6,hold:15},{document:doc,motion:false,onComplete:()=>callbacks++});
 const scene=doc.body.children[0];assert.equal(scene.dataset.motion,'off');assert.equal(scene.attributes['aria-live'],'polite');
 assert.equal(scene.children[0].children.some(e=>e.tag==='button'),false);
 await new Promise(resolve=>setTimeout(resolve,45));
 assert.equal(callbacks,1);assert.equal(doc.body.children.length,0);cancel();assert.equal(callbacks,1);
 const stop=mountAbilityAction({side:0,kind:'annex',title:'Your Annex',detail:'Cards swapped.'},{document:doc,onComplete:()=>callbacks++});stop();
 assert.equal(doc.body.children.length,0);assert.equal(callbacks,1);
});
test('prior round Boomerang, Recon and Sabotage scenes never replay in the next Command phase',()=>{
 const s=fixture(),feed=createActionFeed();s.round=2;s.phase='play';
 s.universalEvents=[{kind:'boomerang',side:1,target:0,rank:14}];
 s.reconLog=[{side:0,ownRank:2,opposingRank:9}];
 s.sabotageLog=[{actor:0,target:1,rank:8}];
 const first=feed(s);assert.equal(first.filter(x=>['boomerang','advanced-recon','systems-sabotage'].includes(x.kind)).length,3);
 s.phase='resolve';s.result={round:2};assert.deepEqual(feed(s),[]);
 s.round=3;s.phase='shop';assert.deepEqual(feed(s),[]);
 // next() clears logs, then a genuinely new Boomerang in the new engagement
 // must receive its full card-specific announcement, not a generic fallback.
 delete s.universalEvents;delete s.reconLog;delete s.sabotageLog;s.phase='prepare';assert.deepEqual(feed(s),[]);
 s.phase='play';s.universalEvents=[{kind:'boomerang',side:1,target:0,rank:14}];const next=feed(s);
 assert.equal(next.length,1);assert.match(next[0].detail,/Your 14 returned to hand/);assert.deepEqual(feed(s),[]);
});

test('shared action lifecycle fades before auto/Continue dismissal and cancels instantly without completing',async()=>{
 const {showActionScene,ACTION_FADE_OUT_MS}=await import('./combat-action-v1203.mjs');
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 let visible=false,completions=0;
 const scene={dataset:{},remove(){visible=false}};
 const doc={body:{append(){visible=true}}};
 const options={document:doc,motion:true,hold:ACTION_FADE_OUT_MS+35,onComplete:()=>completions++};
 let lifecycle=showActionScene(scene,options);
 assert.equal(visible,true);assert.equal(scene.dataset.phase,'showing');
 await delay(60);assert.equal(scene.dataset.phase,'leaving');assert.equal(visible,true);assert.equal(completions,0);
 lifecycle.dismiss();await delay(ACTION_FADE_OUT_MS);assert.equal(visible,false);assert.equal(completions,1);
 lifecycle=showActionScene(scene,options);lifecycle.dismiss();assert.equal(scene.dataset.phase,'leaving');assert.equal(visible,true);
 lifecycle.cancel();assert.equal(visible,false);await delay(ACTION_FADE_OUT_MS+30);assert.equal(completions,1);
 lifecycle=showActionScene(scene,{...options,motion:false});lifecycle.dismiss();assert.equal(visible,false);assert.equal(completions,2);
});

test('shared action queue mounts on next task after board repaint, never delays a legal action',async()=>{
 const {createActionQueue}=await import('./combat-action-feed-v1205.mjs');
 let tasks=new Map(),next=0,active,painted=false;const mounted=[],cancelled=[];
 const q=createActionQueue({schedule:cb=>{tasks.set(++next,cb);return next},unschedule:id=>tasks.delete(id),
  mount:(story,o)=>{assert.ok(painted,'board state has painted before message');mounted.push(story.title);active=o.onComplete;return ()=>cancelled.push(story.title)}});
 const tick=()=>{const [id,fn]=tasks.entries().next().value;tasks.delete(id);fn()};
 q.enqueue('match:1',[{title:'Boomerang'},{title:'Reverse'}]);
 assert.deepEqual(mounted,[]);
 // A player can act while the message is being scheduled or displayed.
 painted=true;tick();assert.deepEqual(mounted,['Boomerang']);
 q.enqueue('match:1',[{title:'Ghost'}]);assert.equal(tasks.size,0);
 active();tick();assert.deepEqual(mounted,['Boomerang','Reverse']);
 active();tick();assert.deepEqual(mounted,['Boomerang','Reverse','Ghost']);
 q.sync('match:2');assert.deepEqual(cancelled,['Ghost']);
 const staleComplete=active;staleComplete();assert.equal(tasks.size,0);
});
test('public network stories use only activated status rows, no stale reconnect or duplicate events',async()=>{
 const {createPublicActionFeed}=await import('./combat-action-feed-v1205.mjs');
 const feed=createPublicActionFeed();
 const row={actor:'enemy',side:1,id:'boomerang',state:'resolved',title:'ENEMY BOOMERANG RESOLVED',detail:'CARD RETURNED TO HAND'};
 assert.deepEqual(feed('a',1,[]),[]);
 assert.deepEqual(feed('a',1,[{...row,state:'selected'}]),[]);
 assert.deepEqual(feed('a',1,[row]),[{side:1,kind:'boomerang',title:row.title,detail:row.detail,result:''}]);
 assert.deepEqual(feed('a',1,[row]),[]);
 assert.equal(feed('a',2,[row]).length,1);
 assert.deepEqual(feed('b',2,[row]),[]);
});
test('all registered public CP effects share the same network notification route',async()=>{
 const {createPublicActionFeed}=await import('./combat-action-feed-v1205.mjs');
 const {CP_NAMES}=await import('./cp-status-model-v1207.mjs');
 const feed=createPublicActionFeed();feed('match',1,[]);
 const rows=Object.entries(CP_NAMES).map(([id,name])=>({actor:1,side:1,id,state:'resolved',title:name,detail:'Public effect'}));
 const stories=feed('match',1,rows);
 assert.equal(stories.length,rows.length);
 assert.deepEqual(stories.map(x=>x.kind),rows.map(x=>x.id));
});
test('Boomerang retains exact source slot for duplicate-ranked public battlefield cards',()=>{
 const s=fixture();s.phase='play';s.round=3;s.turn=1;s.leader=1;
 Object.assign(s.players[0],{cp:4,played:[14,6,6],hand:[4,3],discard:[],deck:[]});
 Object.assign(s.players[1],{cp:4,played:[13,7,2],hand:[8,9],discard:[],deck:[],ability:'boomerang'});
 s.universalPending={side:1,kind:'boomerang'};
 assert.ok(chooseUniversal(s,1,null,2));
 const story=createActionFeed({label})(s).find(x=>x.kind==='boomerang');
 assert.equal(story.returnSlot,2);assert.equal(story.returnSide,0);
 assert.deepEqual(s.players[0].played,[14,6]);
});

test('round banner owns the announcement lane, then the queued CP effect displays once',async()=>{
 const {createActionQueue}=await import('./combat-action-feed-v1205.mjs');
 let tasks=new Map(),next=0,finish;const mounted=[],cancelled=[];
 const q=createActionQueue({schedule:cb=>{tasks.set(++next,cb);return next},unschedule:id=>tasks.delete(id),
  mount:(story,o)=>{mounted.push(story.title);finish=o.onComplete;return ()=>cancelled.push(story.title)}});
 const tick=()=>{const [id,fn]=tasks.entries().next().value;tasks.delete(id);fn()};
 // Reproduce the recorded bug: a CP effect queues immediately before
 // announceRound renders the title in the same event loop turn.
 q.enqueue('match:2',[{kind:'illegal-upgrade',title:'Enemy Illegal Upgrade resolved'}]);
 const staleTask=[...tasks.values()][0];
 q.block('match:2',true);
 q.enqueue('match:2',[{kind:'warp-world',title:'Warp World activated'}]);
 assert.equal(tasks.size,0);staleTask();assert.deepEqual(mounted,[]);
 q.block('match:2',true);assert.equal(tasks.size,0);
 q.block('match:2',false);assert.equal(tasks.size,1);
 tick();assert.deepEqual(mounted,['Enemy Illegal Upgrade resolved']);
 finish();tick();assert.deepEqual(mounted,['Enemy Illegal Upgrade resolved','Warp World activated']);
 finish();assert.equal(tasks.size,0);assert.deepEqual(cancelled,[]);
});

test('blocking suspends an already visible effect and navigation discards deferred announcements',async()=>{
 const {createActionQueue}=await import('./combat-action-feed-v1205.mjs');
 let tasks=new Map(),next=0,finish;const mounted=[],cancelled=[];
 const q=createActionQueue({schedule:cb=>{tasks.set(++next,cb);return next},unschedule:id=>tasks.delete(id),
  mount:(story,o)=>{mounted.push(story.title);finish=o.onComplete;return ()=>cancelled.push(story.title)}});
 const tick=()=>{const [id,fn]=tasks.entries().next().value;tasks.delete(id);fn()};
 q.enqueue('match:2',[{title:'CP effect'}]);tick();const staleFinish=finish;
 q.block('match:2',true);assert.deepEqual(cancelled,['CP effect']);
 staleFinish();assert.equal(tasks.size,0);
 q.block('match:2',false);tick();assert.deepEqual(mounted,['CP effect','CP effect']);
 q.block('match:2',true);q.sync('match:3');q.block('match:3',false);
 assert.equal(tasks.size,0);
 q.enqueue('match:3',[{title:'New round effect'}]);tick();assert.equal(mounted.at(-1),'New round effect');finish();
});
