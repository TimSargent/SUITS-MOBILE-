import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {feedbackInput,feedbackOffset,FEEDBACK_CATEGORIES} from './player-feedback-contract-v1233.mjs';
import {mountPlayerFeedback,feedbackMenuPreview} from './player-feedback-v1233.mjs';
import {installPlayerFeedbackInbox} from './dev-room-player-feedback-v1233.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const id='a0000000-0000-4000-8000-000000000001',id2='a0000000-0000-4000-8000-000000000002';
const report={clientId:id,category:'bug',title:'  Card animation  ',description:'  Card overlaps the battlefield.  ',build:'1.2.33'};
const rawReport={action:'submitPlayerFeedback',...report,userId:'spoofed',author:'spoofed',status:'done'};
test('shared validation normalizes fields and rejects malformed/oversized/forged input',()=>{
 assert.deepEqual(Object.keys(FEEDBACK_CATEGORIES),['bug','balance','mechanics','idea','other']);
 assert.deepEqual(feedbackInput(rawReport),{clientId:id,category:'bug',title:'Card animation',description:'Card overlaps the battlefield.',build:'1.2.33'});
 for(const patch of [{clientId:'fake'},{category:'__proto__'},{category:'planned'},{title:'  '},{title:'x'.repeat(101)},{description:'x'.repeat(2401)},{description:'          '},{build:'1.2.33-dev'},{build:'1x2x33'},{description:null}])assert.equal(feedbackInput({...report,...patch}),null);
 assert.equal(feedbackOffset({}),0);assert.equal(feedbackOffset({offset:50}),50);
 for(const offset of [-1,1.2,'0',1000001,NaN])assert.equal(feedbackOffset({offset}),null);
 assert.equal(read('./player-feedback-contract-v1233.mjs'),read('./supabase/functions/suits-dev-room/player-feedback-contract-v1233.mjs'));
});
test('live Play heading, eighth slide, form labels, account reset and private Dev Room inbox are wired',()=>{
 const html=read('./accounts-v070.html'),intro=read('./first-login-intro-v1220.mjs'),room=read('./dev-room.html'),roomJs=read('./dev-room-v1113.mjs');
 assert.match(html,/id="submit-feedback-nav"[^>]*>Submit Feedback<\/button>/);
 assert.match(html,/playHeading\.classList\.add\('suits-feedback-heading'\);playHeading\.append\(\$\('submit-feedback-nav'\)\)/);
 assert.match(html,/id="feedback-send"[^>]*>Send Feedback<\/button>/);
 assert.match(html,/await syncCloud\.logout\(\);playerFeedback\?\.reset\(\)/);
 assert.match(html,/session\?\.user\?\.id!==owner/);
 assert.match(feedbackMenuPreview(),/Play[\s\S]*Submit Feedback[\s\S]*CAREER/);
 assert.match(intro,/Tap '\+FEEDBACK_BUTTON_LABEL\+' beside the Play heading/);
 assert.match(room,/<div id="room" class="room" hidden>\s*<section class="panel" id="player-feedback-inbox"/);
 assert.match(roomJs,/feedbackInbox\.reset\(\)/);
 assert.match(roomJs,/\$\('room'\)\.hidden=false;void feedbackInbox\.load\(0\)/);
 assert.match(read('./dev-room-player-feedback-v1233.mjs'),/node\.textContent=content/);
 assert.doesNotMatch(read('./dev-room-player-feedback-v1233.mjs'),/innerHTML/);
});
function node(tag='div'){
 const e={tag,hidden:false,disabled:false,value:'',textContent:'',innerHTML:'',children:[],listeners:{},dataset:{},focus(){this.focused=true},addEventListener(type,listener){this.listeners[type]=listener},replaceChildren(...children){this.children=children},append(...children){this.children.push(...children)},fire(type){return this.listeners[type]?.({preventDefault(){}})}};
 return e;
}
function formHarness(send){
 const nodes=Object.fromEntries(['feedback-form','feedback-category','feedback-title','feedback-description','feedback-send','feedback-cancel','feedback-status','feedback-done'].map(id=>[id,node()]));
 nodes['feedback-form'].reset=()=>{nodes['feedback-category'].value='bug';nodes['feedback-title'].value='';nodes['feedback-description'].value=''};
 const dialog={...node('dialog'),open:false,querySelector:id=>nodes[id.slice(1)],ownerDocument:{createElement:node},showModal(){this.open=true},close(){this.open=false}};
 let uid='alice',i=0;const button=node('button'),current=()=>uid;
 const mounted=mountPlayerFeedback({button,dialog,owner:current,build:()=>report.build,send,makeId:()=>[id,id2][i++]});
 function fill(){nodes['feedback-category'].value='bug';nodes['feedback-title'].value=report.title;nodes['feedback-description'].value=report.description}
 return {nodes,dialog,button,mounted,fill,setOwner:v=>uid=v,submit:()=>nodes['feedback-form'].fire('submit')};
}
test('form preserves the draft and idempotency token after failure; locks repeated taps and waits for a real receipt',async()=>{
 let n=0;const requests=[];
 const h=formHarness(async(body,owner)=>{requests.push({body,owner});if(++n===1)throw Error('Offline');return{id:'ticket'}});
 assert.equal(h.mounted.open(),true);h.fill();await h.submit();
 assert.equal(h.nodes['feedback-description'].value,report.description);assert.match(h.nodes['feedback-status'].textContent,/Offline/);
 await h.submit();
 assert.equal(requests.length,2);assert.equal(requests[0].body.clientId,requests[1].body.clientId);
 assert.equal(requests[1].owner,'alice');assert.equal(h.nodes['feedback-form'].hidden,true);
 assert.match(h.nodes['feedback-status'].textContent,/submitted to the SUITS developers/);
 h.nodes['feedback-done'].fire('click');assert.equal(h.dialog.open,false);
 assert.equal(h.mounted.open(),true);assert.equal(h.nodes['feedback-description'].value,'');
});
test('rapid taps send only one request; logout/account switch clears form and ignores late replies',async()=>{
 let resolve;let sent=0;const h=formHarness(()=>{sent++;return new Promise(r=>resolve=r)});
 h.mounted.open();h.fill();const wait=h.submit();await h.submit();assert.equal(sent,1);assert.equal(h.nodes['feedback-send'].disabled,true);
 h.setOwner('bob');h.mounted.reset();assert.equal(h.dialog.open,false);h.mounted.open();assert.equal(h.nodes['feedback-description'].value,'');
 resolve({id:'old-account'});await wait;assert.equal(h.nodes['feedback-status'].textContent,'');assert.equal(h.nodes['feedback-form'].hidden,false);
 h.mounted.reset();h.setOwner(null);assert.equal(h.mounted.open(),false);
});
test('inbox paginates, safely renders literal report text, and clears old results when access changes',async()=>{
 const nodes=Object.fromEntries(['player-feedback-list','player-feedback-status','player-feedback-prev','player-feedback-next','player-feedback-refresh','player-feedback-count'].map(id=>[id,node()]));
 let open=true;const offsets=[],item={id:'a',author:'Tester',title:'<img src=x onerror=alert(1)>',description:'<script>literal report</script>',category:'bug',build:'1.2.33',createdAt:'2026-12-25T20:00:00Z'};
 const api={devRoom:async({offset})=>{offsets.push(offset);return{items:[item],total:51}}};
 const inbox=installPlayerFeedbackInbox({getApi:()=>api,isOpen:()=>open,doc:{getElementById:id=>nodes[id],createElement:node}});
 await inbox.load(0);const card=nodes['player-feedback-list'].children[0];
 assert.equal(card.children[1].textContent,item.title);assert.equal(card.children[3].textContent,item.description);
 assert.equal(nodes['player-feedback-next'].disabled,false);
 await inbox.load(50);assert.deepEqual(offsets,[0,50]);assert.equal(nodes['player-feedback-next'].disabled,true);
 open=false;inbox.reset();assert.deepEqual(nodes['player-feedback-list'].children,[]);assert.equal(nodes['player-feedback-count'].textContent,'');
 await inbox.load(0);assert.deepEqual(offsets,[0,50]);
});
test('private SQL follows the existing service-only API boundary, claim check, idempotency and rate-limit rules',()=>{
 const sql=read('./supabase/migrations/20261226002117_suits_player_feedback.sql');
 assert.match(sql,/create table suits_dev_private\.player_feedback/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/revoke all on suits_dev_private\.player_feedback from public, anon, authenticated, service_role/);
 assert.match(sql,/grant select, insert on suits_dev_private\.player_feedback to service_role/);
 assert.match(sql,/unique \(user_id, client_id\)/);assert.match(sql,/references public\.suits_accounts\(user_id\) on delete cascade/);
 assert.match(sql,/select screen_name into player_name from public\.suits_accounts where user_id=p_user/);
 assert.match(sql,/pg_advisory_xact_lock[\s\S]*select \* into previous[\s\S]*if found[\s\S]*interval '24 hours'\)>=10[\s\S]*insert into suits_dev_private\.player_feedback/);
 assert.match(sql,/if not public\.suits_dev_room_access\(p_user\) then return null/);
 assert.match(sql,/order by created_at desc,id desc limit 50 offset p_offset/);
 for(const fn of ['submit_player_feedback','list_player_feedback']){
  assert.match(sql,new RegExp('revoke all on function public\\.suits_dev_room_'+fn+'\\([^)]*\\) from public, anon, authenticated'));
  assert.match(sql,new RegExp('grant execute on function public\\.suits_dev_room_'+fn+'\\([^)]*\\) to service_role'));
 }
 assert.equal((sql.match(/security invoker/g)||[]).length,2);
 assert.doesNotMatch(sql,/grant[^;]+\bto (?:public|anon|authenticated)\b/i);
});
