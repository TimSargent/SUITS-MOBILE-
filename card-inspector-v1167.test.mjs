import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectionIdentity,verifiedIdentity,deploymentObservation,createDeploymentRecorder,inspectRows,createInspectorDismissal} from './card-inspector-v1167.mjs';
import {accounts} from './accounts-v070.mjs';
const uid='00000000-0000-4000-8000-000000000002',other='00000000-0000-4000-8000-000000000001';
const deck={faction:'Diamonds',edition:1,serial:2,owner_user_id:uid,card_count:13,awarded_at:'2026-12-17T09:58:03Z'};
const row={rank:13,faction:'Diamonds',collectorId:'DIA-01-00002-13'};
const ctx={matchId:'match-123',round:1,mode:'career',record:true};
test('Only the matching real collectible identity may receive history',()=>{
 assert.equal(verifiedIdentity(row,deck).cardId,row.collectorId);
 for(const e of [{...row,collectorId:'DIA-01-00001-13'},{...row,faction:'Verd'},{...row,collectorId:null},{...row,rank:12}])assert.equal(verifiedIdentity(e,deck),null);
 assert.equal(verifiedIdentity(row,null),null);
 assert.deepEqual(deploymentObservation(row,deck,ctx),{faction:'Diamonds',edition:1,serial:2,card_position:13,owner_user_id:uid,mode:'career',match_id:'match-123',round_no:1});
 for(const c of [{...ctx,record:false},{...ctx,matchId:''},{...ctx,mode:'playtest'},{...ctx,round:0}])assert.equal(deploymentObservation(row,deck,c),null);
});
test('Record deployments once per engagement, retry failures, reset on account changes',async()=>{
 let clock=0,calls=[],fail=true;
 const recorder=createDeploymentRecorder({recordCollectibleEvents:async rows=>{calls.push(rows);return !fail}},()=>clock);
 recorder.add([row,row],deck,ctx);assert.equal(await recorder.flush(),false);assert.equal(calls.length,1);assert.equal(calls[0].length,1);
 fail=false;recorder.add([row],deck,ctx);assert.equal(await recorder.flush(),false);assert.equal(calls.length,1);
 clock=5001;recorder.add([row],deck,ctx);assert.equal(await recorder.flush(),true);assert.equal(calls.length,2);
 recorder.add([row],deck,ctx);await recorder.flush();assert.equal(calls.length,2);
 recorder.add([row],deck,{...ctx,round:2});await recorder.flush();assert.equal(calls.length,3);assert.equal(calls[2][0].round_no,2);
 recorder.reset();recorder.add([row],null,ctx);await recorder.flush();assert.equal(calls.length,3);
});
test('Field inspector maps real visible deployed ranks and excludes placeholders',()=>{
 const el={dataset:{collectorId:row.collectorId}};
 const field={querySelectorAll:selector=>{assert.equal(selector,':scope > .card:not(.slot)');return [el]}};
 assert.deepEqual(inspectRows(field,[13,11],(r,i)=>({rank:r,key:i})),[{rank:13,key:0,element:el,collectorId:row.collectorId}]);
});
test('History requests are authenticated, owner scoped and idempotent',async()=>{
 const session={user:{id:uid},access_token:'test-token',expires_at:Date.now()/1000+3600};
 const map=new Map([['suits.cloud.session.v1',JSON.stringify(session)]]),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const calls=[];
 const api=accounts(storage,()=>{},async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>options.method==='GET'?[{mode:'career',round_no:1,recorded_at:deck.awarded_at}]:null}});
 const event=deploymentObservation(row,deck,ctx);
 assert.equal(await api.recordCollectibleEvents([event]),true);
 assert.equal(calls[0].options.method,'POST');assert.ok(calls[0].url.includes('on_conflict='));assert.ok(calls[0].options.headers.Prefer.includes('ignore-duplicates'));assert.equal(calls[0].options.headers.Authorization,'Bearer test-token');
 assert.deepEqual(JSON.parse(calls[0].options.body),[event]);assert.equal(await api.recordCollectibleEvents([{...event,owner_user_id:other}]),false);
 const history=await api.collectibleCardHistory(deck,13);assert.equal(history.length,1);assert.equal(calls[1].options.method,'GET');assert.ok(calls[1].url.includes(uid));assert.ok(calls[1].url.includes('card_position=eq.13'));
 await assert.rejects(api.collectibleCardHistory({...deck,owner_user_id:other},13));assert.equal(calls.length,2);
});
test('All live layouts attach inspector; combat action controls retain precedence',()=>{
 const source=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 for(const f of ['accounts-v070.html','multiplayer-v100.html','tables-battlefield.mjs']){const s=source(f);assert.ok(s.includes('mountCardInspector'),f);assert.ok(s.includes('cardInspector.refresh'),f)}
 assert.ok(source('collection-v1165.html').includes('inspector.open'));
 assert.ok(source('card-inspector-v1167.mjs').includes("!element.hasAttribute('data-action')"));
 assert.ok(source('card-inspector-v1167.css').includes('rotateY(180deg)'));
 assert.ok(source('card-inspector-v1167.css').includes('prefers-reduced-motion'));
});

test('Animated dismissal supports rapid reopen and immediately tears down on navigation or reduced motion',async()=>{
 const classes=new Set();const el={classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}};
 let completed=0,motion=true;
 const dismissal=createInspectorDismissal(el,()=>completed++,()=>motion,20);
 dismissal.dismiss();assert.ok(classes.has('is-leaving'));assert.equal(completed,0);
 dismissal.cancel();await new Promise(resolve=>setTimeout(resolve,35));assert.equal(completed,0);assert.ok(!classes.has('is-leaving'));
 dismissal.dismiss();dismissal.dismiss();await new Promise(resolve=>setTimeout(resolve,35));assert.equal(completed,1);assert.ok(!classes.has('is-leaving'));
 dismissal.dismiss();dismissal.dismiss(true);assert.equal(completed,2);await new Promise(resolve=>setTimeout(resolve,35));assert.equal(completed,2);
 motion=false;dismissal.dismiss();assert.equal(completed,3);assert.ok(!classes.has('is-leaving'));
});
test('Inspector entrance surfaces animate separately; flip timing remains unchanged',()=>{
 const css=readFileSync(new URL('./card-inspector-v1167.css',import.meta.url),'utf8');
 assert.ok(css.includes('inspect-bubble-in 210ms'));
 assert.ok(css.includes('inspect-preview-in 300ms'));
 assert.ok(css.includes('inspect-backdrop-in 270ms'));
 assert.ok(css.includes('inspect-preview-out 190ms'));
 assert.ok(css.includes('transition:transform 480ms cubic-bezier(.25,.75,.22,1)'));
 assert.ok(css.includes('dialog.card-inspector[open].no-motion::backdrop'));
 for(const f of ['accounts-v070.html','multiplayer-v100.html','tables-battlefield.mjs','collection-v1165.html'])assert.ok(readFileSync(new URL(f,import.meta.url),'utf8').match(/card-inspector-v1167\.mjs\?v=(1193|1197|1201|1223)/),f);
 for(const f of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html','collection-v1165.html'])assert.ok(readFileSync(new URL(f,import.meta.url),'utf8').includes('card-inspector-v1167.css?v=1193'),f);
});

test('Verd owner deployments have their own faction and card IDs even with two decks',async()=>{
 const verd={...deck,faction:'Verd',serial:1,art_variant:'joshua-relic'};
 const ace={rank:14,faction:'Verd',collectorId:'VERD-01-00001-01'};
 assert.equal(verifiedIdentity(ace,[deck,verd]).cardId,ace.collectorId);
 assert.equal(verifiedIdentity(ace,deck),null);
 const calls=[];const recorder=createDeploymentRecorder({recordCollectibleEvents:async batch=>{calls.push(...batch);return true}});
 recorder.add([row,ace],[deck,verd],ctx);await recorder.flush();
 assert.equal(calls.length,2);assert.equal(calls[1].faction,'Verd');assert.equal(calls[1].card_position,1);
});


test('Card itself is the visible flip surface; history controls retain their clicks',()=>{
 const s=readFileSync(new URL('./card-inspector-v1167.mjs',import.meta.url),'utf8');
 const css=readFileSync(new URL('./card-inspector-v1167.css',import.meta.url),'utf8');
 assert.match(s,/stage\.append\(flip,flipper\);layout\.append\(stage\)/);
 assert.match(s,/stage\.addEventListener\('click'/);
 assert.match(s,/if\(dragged\|\|e\.target\.closest/);
 assert.match(s,/front\.inert=on;back\.inert=!on/);
 assert.doesNotMatch(s,/node\('button','card-inspect-flip'/);
 assert.match(css,/\.card-inspect-toggle\{[^}]*clip-path:inset\(50%\)/);
 assert.match(css,/\.card-inspect-layout\{[^}]*grid-template-columns:minmax\(0,1fr\);/);
});

test('public opponent identity is display-only, exact slot/ID-bound, and never treated as inventory',()=>{
 const opponent={faction:'Verd',edition:1,serial:1,owner_user_id:other,card_count:13,card_position:13,card_id:'VERD-01-00001-13',art_variant:'joshua-relic',foil_positions:[13]};
 const r={rank:13,faction:'Verd',collectorId:opponent.card_id,publicAppearance:opponent};
 const view=inspectionIdentity(r,[deck]);
 assert.equal(view.id.cardId,opponent.card_id);assert.equal(view.publicOnly,true);
 assert.equal(deploymentObservation(r,[deck],ctx),null);
 for(const bad of [{...r,collectorId:'VERD-01-00002-13'},{...r,rank:12},{...r,faction:'Diamonds'},{...r,publicAppearance:{...opponent,card_id:'VERD-01-00002-13'}}])assert.equal(inspectionIdentity(bad,[deck]).id,null);
 assert.equal(inspectionIdentity(r,[opponent]).publicOnly,false);
});
