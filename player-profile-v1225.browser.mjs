import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium',out=resolve(process.env.VISUAL_OUTPUT||'player-profile-visuals',engine);
mkdirSync(out,{recursive:true});
const source=readFileSync('accounts-v070.html','utf8'),marker='try{if(basicTrainingRequested){startBasicTraining();';
assert.ok(source.includes(marker));
// Only substitute the remote account service in the live page. Real verification
// continuation, claim form, enter(), deck and collection adapters, live menu,
// inline Arsenal, introduction and guided training remain unchanged.
const seam=`
if(new URL(location.href).searchParams.has('welcomeFixture')){
 const key='fixture.account',cloudId=uid=>'fixture.cloud.'+uid;
 const user=()=>{const id=sessionStorage.getItem(key);return id?{id,email:id+'@example.test',email_confirmed_at:'2026-12-24T00:00:00Z',user_metadata:{}}:null};
 const restore=(name,local,u=user())=>{
  if(!u)throw Error('Fixture requires verified user');
  const stored=JSON.parse(localStorage.getItem(cloudId(u.id))||'null');
  if(stored)return stored;
  if(!name)throw Object.assign(Error('Callsign required'),{status:400,accountStep:'claim'});
  return {...blank(),nickname:name,accountUid:u.id,preferredFaction:'Diamonds',xp:1024,wins:42,losses:27,draws:2,streak:3,best:5,medals:{first:8},factions:{Diamonds:{xp:500,wins:12,losses:8}}};
 };
 Object.assign(syncCloud,{
  enabled:()=>!!user(),
  async user(){return user()},async auth(){return {user:user()}},
  async acceptRecovery(access){sessionStorage.setItem(key,access);return {user:user()}},
  async restore(name,local,u){return restore(name,local,u||user())},
  async collectibleCards(){return {uid:user()?.id,cards:[]}},
  async loadDecks(){return {uid:user()?.id,profile:profile,data:{active:'starter:Diamonds',decks:[]}}},
  async refreshProgress(){return {uid:user()?.id,snapshot:JSON.parse(localStorage.getItem(cloudId(user()?.id))||'null')||{},onlineHistory:[],dailyHistory:[]}},
  sync(p){window.fixtureSyncCalls=(window.fixtureSyncCalls||0)+1;localStorage.setItem(cloudId(p.accountUid),JSON.stringify(p));cloudStatus('Cloud saved · 71 matches');return Promise.resolve()},
  async flush(){},async referralStatus(){return {unlocked:false}},async devRoom(){return {allowed:false}},async tradingTable(){return {offers:[]}},
  async multiplayer(){return {uid:user()?.id,online:[],matches:[],skill:{rating:1340,peak:1380,wins:12,losses:8}}},async rankLabels(){return []},async logout(){sessionStorage.removeItem(key)},
  async syncSettings(){},async playerSettings(){}
 });
}
`;
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=resolve('.','.'+decodeURIComponent(u.pathname));if(!p.startsWith(resolve('.')+'/')||!existsSync(p)||!statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(p===resolve('accounts-v070.html')&&u.searchParams.has('welcomeFixture')?source.replace(marker,seam+marker):readFileSync(p))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
const rects=async(page,selectors)=>page.evaluate(s=>Object.fromEntries(s.map(x=>{let e=document.querySelector(x);if(!e)return[x,null];let r=e.getBoundingClientRect();return[x,{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,right:r.right,scroll:e.scrollHeight-e.clientHeight}]})),selectors);
const pause=async page=>{await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('img')].filter(e=>e.getClientRects().length&&!e.hidden).map(e=>e.decode().catch(()=>{})))});await page.waitForTimeout(150)};

const failures=[];
try{
 for(const [w,h] of [[320,568],[390,844],[430,932],[768,840],[834,1040],[1180,760]]){
  const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce',acceptDownloads:true}),errors=[],name=w+'x'+h;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{
   await page.goto(base+'/accounts-v070.html?welcomeFixture=1#type=signup&access_token=profile-one&refresh_token=sample');
   await page.locator('#onboarding[data-account-mode=claim]').waitFor({state:'visible'});
   await page.locator('#onboard-name').fill('QA Commander');
   await page.locator('#onboard-submit').click();
   await page.locator('#suits-intro[open]').waitFor();
   for(let n=1;n<=5;n++)await page.locator('[data-intro-next]').click();
   await page.locator('[data-intro-skip]').click();
   await page.locator('#suits-intro').waitFor({state:'hidden'});
   const profileTab=page.locator('.v11-nav [data-page=profile]');
   await profileTab.click();
   assert.equal(await page.locator('[data-page=profile].v11-page').isVisible(),true);
   assert.equal(await page.locator('#medal-nav,#cloud-nav,#customization-nav,.v11-page[data-page=service],.v11-profile-service').count(),0);
   assert.match(await page.locator('#profile-nav').innerText(),/Player Profile/);
   assert.ok(await page.locator('#settings-nav').isVisible());
   assert.ok(await page.locator('.patch-notes-link').isVisible());
   await pause(page);
   await page.screenshot({path:out+'/'+name+'-menu.png',animations:'disabled'});
   await page.locator('#profile-nav').click();
   const panel=page.locator('#profile-menu');
   await panel.waitFor();
   assert.match(await panel.locator('#profile-label').innerText(),/QA Commander[\s\S]*1024 XP/);
   assert.match(await panel.locator('#v11-dossier-record').innerText(),/42–27/);
   await page.waitForFunction(()=>document.querySelector('#v11-dossier-record').textContent.includes('1340 rating'),null,{timeout:15000});
   assert.equal(await page.locator('#v11-dossier-record').count(),1);
   assert.equal(await panel.locator('#profile-hero-level').innerText(),'Level 2');
   assert.match(await panel.locator('#profile-hero-next').innerText(),/524 \/ 575 XP/);
   const [stats,tools]=await Promise.all([panel.locator('#profile-stats').boundingBox(),panel.locator('.profile-secondary').boundingBox()]);
   if(w>=700){assert.ok(tools.x>=stats.x+stats.width+8&&Math.abs(tools.y-stats.y)<3,JSON.stringify({name,stats,tools}))}
   else assert.ok(tools.y>=stats.y+stats.height,JSON.stringify({name,stats,tools}));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await pause(page);await page.screenshot({path:out+'/'+name+'-dashboard.png',animations:'disabled'});
   const mastery=panel.locator('.v11-mastery');
   await mastery.locator('summary').click();
   assert.match(await mastery.innerText(),/Diamonds · 500 mastery XP/);
   await panel.locator('.v1225-medal-details summary').click();
   assert.match(await panel.locator('.medal-tile.earned').first().innerText(),/First Strike[\s\S]*8×/);
   await panel.locator('.v1225-medal-details summary').evaluate(e=>e.scrollIntoView({block:'start'}));
   await page.screenshot({path:out+'/'+name+'-medals.png',animations:'disabled'});
   await panel.locator('.v1225-medal-details summary').click();
   await panel.locator('.profile-account-details summary').click();assert.equal(await panel.locator('#nickname').inputValue(),'QA Commander');await panel.locator('.profile-account-details summary').click();
   assert.match(await panel.locator('.v1225-history').getAttribute('href'),/#history$/);
   assert.equal(await page.locator('#cloud-status,#cloud-retry,#export-profile').count(),3);
   const before=await page.evaluate(()=>window.fixtureSyncCalls||0);
   await panel.locator('#cloud-retry').click();
   assert.match(await panel.locator('#cloud-status').innerText(),/Cloud saved · 71 matches/);
   assert.equal(await page.evaluate(()=>window.fixtureSyncCalls),before+1);
   const downloadEvent=page.waitForEvent('download');
   await panel.locator('#export-profile').click();
   const download=await downloadEvent;assert.equal(download.suggestedFilename(),'suits-profile.json');
   const backup=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(backup.nickname,'QA Commander');assert.equal(backup.xp,1024);assert.equal(backup.medals.first,8);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await page.locator('#cloud-retry').evaluate(e=>e.scrollIntoView({block:'center'}));
   const nav=await page.locator('.v11-nav').boundingBox(),sync=await page.locator('#cloud-retry').boundingBox();assert.ok(nav.y>=sync.y+sync.height-2,JSON.stringify({nav,sync}));
   await page.screenshot({path:out+'/'+name+'-cloud.png',animations:'disabled'});
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.screenshot({path:out+'/'+name+'-profile.png',animations:'disabled'});
   await page.locator('.v11-nav [data-page=play]').click();await page.locator('.v1180-profile-quick').click();assert.equal(await page.locator('#profile-nav').getAttribute('aria-expanded'),'true');
   await page.locator('#settings-nav').click();assert.equal(await page.locator('#profile-nav').getAttribute('aria-expanded'),'false');assert.equal(await page.locator('#settings-nav').getAttribute('aria-expanded'),'true');
   const printPreview=page.locator('#card-print-preview');
   await printPreview.scrollIntoViewIfNeeded();await pause(page);
   const printMetrics=()=>printPreview.evaluate(root=>[...root.querySelectorAll('.card')].map(card=>{const r=card.getBoundingClientRect(),c=card.querySelector('.suits-print-corner'),symbol=card.querySelector('.suits-print-symbol');return {w:r.width,h:r.height,font:parseFloat(getComputedStyle(c).fontSize),symbol:parseFloat(getComputedStyle(symbol).width),art:card.querySelector('img').getAttribute('src')}}));
   assert.equal(await printPreview.locator('.card').count(),3);
   const standard=await printMetrics();await printPreview.screenshot({path:out+'/'+name+'-standard-print.png'});
   await page.locator('#card-print-size input[value=large]').check();
   await page.waitForFunction(()=>document.documentElement.dataset.cardPrint==='large');
   const large=await printMetrics();
   for(let i=0;i<standard.length;i++){assert.ok(Math.abs(large[i].font/standard[i].font-1.75)<.03,JSON.stringify({standard,large}));assert.ok(Math.abs(large[i].symbol/standard[i].symbol-1.75)<.03);assert.equal(large[i].w,standard[i].w);assert.equal(large[i].h,standard[i].h);assert.equal(large[i].art,standard[i].art)}
   assert.equal(await page.evaluate(()=>localStorage.getItem('suits.card.print')),'large');
   await printPreview.screenshot({path:out+'/'+name+'-large-print.png'});
   await page.locator('#card-print-size input[value=standard]').check();
   assert.deepEqual(await printMetrics(),standard);
   assert.deepEqual(errors,[]);
   console.log(engine,name,'passed consolidated real UI, medal and rank data, sync, backup, navigation and scrolling');
  }catch(e){await page.screenshot({path:out+'/'+name+'-failure.png',animations:'disabled'}).catch(()=>{});console.error(name,errors,e);failures.push({name,errors,message:String(e)})}
  finally{await page.close()}
 }
 assert.deepEqual(failures,[]);
}finally{await browser.close();server.close()}
