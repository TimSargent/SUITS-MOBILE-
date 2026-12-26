import test from 'node:test';
import assert from 'node:assert/strict';
let handler;
const initialFetch=globalThis.fetch,initialDeno=globalThis.Deno;
const developer='dev',player='playtester',unclaimed='verified-unclaimed';
const authUser=id=>({id,email_confirmed_at:'2026-12-25T00:00:00Z',is_anonymous:false});
const accounts=new Map([[developer,'Developer'],[player,'Playtester']]),members=new Set([developer]);
const users=new Map([[developer,authUser(developer)],[player,authUser(player)],[unclaimed,authUser(unclaimed)],['unverified',{id:'unverified',email_confirmed_at:null}],['anonymous',{id:'anonymous',is_anonymous:true,email_confirmed_at:'2026-12-25T00:00:00Z'}]]);
const db=[],calls=[];
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
const key='test-service-key';
function token(uid){return 'test-token-for-'+uid+'-long-enough'}
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://test.supabase.local':k==='SUPABASE_SERVICE_ROLE_KEY'?key:'test-publishable-key'},serve:f=>{handler=f}};
globalThis.fetch=async(url,options={})=>{
 const u=new URL(url);
 if(u.pathname==='/auth/v1/user'){
  const user=[...users].find(([uid])=>options.headers.Authorization==='Bearer '+token(uid))?.[1];
  return user?json(user):json({},401);
 }
 assert.equal(options.headers.Authorization,'Bearer '+key,'only backend receives the service credential');
 const args=JSON.parse(options.body),name=u.pathname.split('/').at(-1);calls.push({name,args});
 if(name==='suits_dev_room_access')return json(members.has(args.p_user));
 if(name==='suits_dev_room_submit_player_feedback'){
  if(!accounts.has(args.p_user))return json({error:'forbidden'});
  const existing=db.find(r=>r.uid===args.p_user&&r.clientId===args.p_client_id);
  if(existing)return json({id:existing.id});
  if(db.filter(r=>r.uid===args.p_user).length>=10)return json({error:'limit'});
  const item={uid:args.p_user,clientId:args.p_client_id,id:'receipt-'+db.length,author:accounts.get(args.p_user),title:args.p_title,category:args.p_category,description:args.p_description,build:args.p_build,createdAt:'2026-12-25T20:00:00Z'};db.unshift(item);return json({id:item.id});
 }
 if(name==='suits_dev_room_list_player_feedback'){
  if(!members.has(args.p_user))return json(null);
  return json({total:db.length,items:db.slice(args.p_offset,args.p_offset+50).map(({uid,clientId,...row})=>row)});
 }
 throw Error('Unexpected backend call '+name);
};
await import('./supabase/functions/suits-dev-room/index.ts');
const payload={action:'submitPlayerFeedback',clientId:'a0000000-0000-4000-8000-000000000001',category:'mechanics',title:'  Help with CP  ',description:'  I did not understand when I could use my CP.  ',build:'1.2.33'};
async function request(uid,body,{origin='https://playsuits.app',method='POST'}={}){
 const res=await handler(new Request('https://test.supabase.local/functions/v1/suits-dev-room',{method,headers:{Origin:origin,...(uid?{Authorization:'Bearer '+token(uid)}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})}));
 return{status:res.status,data:res.status===204?null:await res.json()};
}
test('verified ordinary player can submit but never read or invoke existing developer controls',async()=>{
 const r=await request(player,{...payload,p_user:developer,author:'Spoofed',userId:developer});
 assert.equal(r.status,200);assert.equal(db.length,1);assert.equal(db[0].author,'Playtester');assert.equal(db[0].uid,player);assert.equal(db[0].title,'Help with CP');
 assert.deepEqual(Object.keys(r.data),['id']);
 assert.equal((await request(player,{action:'listPlayerFeedback'})).status,403);
 for(const action of ['access','snapshot','getRequests','submitRequest','reviewRequest','playerSnapshots','ask']){
  assert.equal((await request(player,{action})).status,403);
 }
 assert.equal(calls.find(c=>c.name==='suits_dev_room_submit_player_feedback').args.p_user,player);
 assert.equal(calls.filter(c=>c.name==='suits_dev_room_list_player_feedback').length,0);
});
test('unauthenticated, anonymous, unverified, and unclaimed accounts cannot submit',async()=>{
 for(const uid of [null,'nonexistent','anonymous','unverified','verified-unclaimed']){
  const before=db.length,r=await request(uid,payload);assert.ok([401,403].includes(r.status),uid+': '+r.status);assert.equal(db.length,before);
 }
 assert.equal((await request(player,payload,{origin:'https://unapproved.example'})).status,403);
 assert.equal((await request(player,payload,{method:'GET'})).status,405);
 assert.equal((await request(player,payload,{method:'OPTIONS'})).status,204);
});
test('invalid input is rejected before database access; retry does not duplicate; developers receive the actual submission',async()=>{
 const before=calls.length;
 assert.equal((await request(player,{...payload,category:'__proto__'})).status,400);
 assert.equal(calls.length,before);
 const retry=await request(player,payload);assert.equal(retry.status,200);assert.equal(db.length,1);
 const inbox=await request(developer,{action:'listPlayerFeedback',offset:0});
 assert.equal(inbox.status,200);assert.equal(inbox.data.total,1);assert.equal(inbox.data.items[0].author,'Playtester');assert.equal(inbox.data.items[0].build,'1.2.33');
 assert.equal(inbox.data.items[0].uid,undefined);assert.equal(inbox.data.items[0].clientId,undefined);
 assert.equal((await request(developer,{action:'listPlayerFeedback',offset:-1})).status,400);
 members.delete(developer);assert.equal((await request(developer,{action:'listPlayerFeedback'})).status,403);members.add(developer);
});
test('server maps the data-layer per-player feedback cap to a useful error',async()=>{
 for(let i=2;i<=10;i++){
  assert.equal((await request(player,{...payload,clientId:'a0000000-0000-4000-8000-'+String(i).padStart(12,'0')})).status,200);
 }
 const eleventh=await request(player,{...payload,clientId:'a0000000-0000-4000-8000-000000000011'});
 assert.equal(eleventh.status,429);assert.match(eleventh.data.error,/10 submissions in 24 hours/);assert.equal(db.length,10);
});
test.after(()=>{globalThis.fetch=initialFetch;if(initialDeno===undefined)delete globalThis.Deno;else globalThis.Deno=initialDeno});
