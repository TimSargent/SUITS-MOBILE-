import {chromium,webkit} from 'playwright';
import {INTRO_COUNT} from './first-login-intro-v1220.mjs';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium',out=resolve(process.env.VISUAL_OUTPUT||'ipad-welcome-visuals',engine);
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
  return {...blank(),nickname:name,accountUid:u.id,preferredFaction:'Diamonds'};
 };
 window.__feedbackFixture=[];
 Object.assign(syncCloud,{
  async user(){return user()},async auth(){return {user:user()}},
  async acceptRecovery(access){sessionStorage.setItem(key,access);return {user:user()}},
  async restore(name,local,u){return restore(name,local,u||user())},
  async collectibleCards(){return {uid:user()?.id,cards:[]}},
  async loadDecks(){return {uid:user()?.id,profile:profile,data:{active:'starter:Diamonds',decks:[]}}},
  async refreshProgress(){return {uid:user()?.id,snapshot:JSON.parse(localStorage.getItem(cloudId(user()?.id))||'null')||{},onlineHistory:[],dailyHistory:[]}},
  sync(p){localStorage.setItem(cloudId(p.accountUid),JSON.stringify(p));return Promise.resolve()},
  async flush(){},async referralStatus(){return {unlocked:false}},async devRoom(body){if(body?.action==='submitPlayerFeedback'){window.__feedbackFixture.push(body);if(window.__feedbackFixture.length===1)throw Error('Fixture network offline');return {id:'fixture-receipt'}}return {allowed:false}},async tradingTable(){return {offers:[]}},
  async multiplayer(){return {uid:user()?.id,online:[],matches:[]}},async rankLabels(){return []},async logout(){sessionStorage.removeItem(key)},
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
 for(const [w,h] of [[390,844],[768,840],[834,1040],[1024,650],[1180,760]]){
  const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'}),errors=[],name=w+'x'+h;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const route=base+'/accounts-v070.html?welcomeFixture=1';
  const newAccount=async uid=>{await page.goto(route+'&accountFixture='+uid+'#type=signup&access_token='+uid+'&refresh_token=sample');await page.locator('#onboarding[data-account-mode=claim]').waitFor({state:'visible'});assert.equal(await page.locator('#suits-intro').isVisible(),false);await page.locator('#onboard-name').fill('New Commander');await page.locator('#onboard-submit').click();await page.locator('#suits-intro[open]').waitFor({state:'visible',timeout:10000});assert.equal(await page.locator('#ability-store').getAttribute('open'),'');assert.equal(await page.locator('#onboarding').isVisible(),false);};
  try{
   await newAccount('account-one');
   for(let n=1;n<=INTRO_COUNT;n++){
    await pause(page);
    const d=await rects(page,['#suits-intro','.intro-body','.intro-foot','.intro-next']);
    assert.equal(await page.locator('#suits-intro').getAttribute('data-step'),String(n));
    assert.ok(d['#suits-intro'].w >= (w>=600?Math.min(w*.8,690):w-1),JSON.stringify(d));
    assert.ok(d['.intro-next'].bottom<=h+1&&d['.intro-next'].h>=44,JSON.stringify(d));
    assert.equal(await page.locator('.intro-body').evaluate(e=>e.scrollWidth-e.clientWidth<=2),true);
    if(w>=600)assert.ok(d['.intro-body'].scroll<=2,JSON.stringify({name,n,problem:'tablet intro copy should fit',d}));
    await page.screenshot({path:out+'/'+name+'-intro-'+n+'.png',animations:'disabled'});
    if(n<INTRO_COUNT)await page.locator('[data-intro-next]').click();
   }
   await page.locator('[data-intro-back]').click();await page.locator('[data-intro-next]').click();
   await page.locator('[data-intro-skip]').click();await page.locator('#suits-intro').waitFor({state:'hidden'});
   await pause(page);
   const d=await rects(page,['#pull-surface','#career','.v11-play-tiles','.v11-nav','#rules-nav']);
   assert.ok(d['#pull-surface'].w>=(w>=600?Math.min(w*.88,1080):w-2),JSON.stringify(d));
   assert.ok(d['.v11-nav'].w>=(w>=600?Math.min(w*.88,1080):w-2)&&d['.v11-nav'].bottom<=h+1,JSON.stringify(d));
   assert.ok(d['#career'].w>=(w>=900?390:w>=600?w*.77:300),JSON.stringify(d));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
   if(w>=600)assert.ok(d['#rules-nav'].bottom<=d['.v11-nav'].y+2,JSON.stringify({name,problem:'Academy should be visible above nav',d}));
   await page.screenshot({path:out+'/'+name+'-menu.png',animations:'disabled'});
   // The feedback illustration must match the actual menu location; no lobby or Profile detour.
   const feedbackButton=page.locator('.v11-page[data-page=play] .v11-section-head #submit-feedback-nav');
   assert.equal(await feedbackButton.isVisible(),true);
   const f=await rects(page,['#submit-feedback-nav','.v11-page[data-page=play] .v11-section-head','.v11-nav']);
   assert.ok(f['#submit-feedback-nav'].h>=44&&f['#submit-feedback-nav'].bottom<=f['.v11-nav'].y,JSON.stringify(f));
   await feedbackButton.click();
   const feedback=page.locator('#feedback-dialog');await feedback.waitFor();
   await feedback.locator('#feedback-category').selectOption('mechanics');
   await feedback.locator('#feedback-title').fill('How does CP work?');
   await feedback.locator('#feedback-description').fill('I need more information about when CP can be spent.');
   await page.screenshot({path:out+'/'+name+'-feedback-form.png',animations:'disabled'});
   await feedback.getByRole('button',{name:'Send Feedback'}).click();
   await feedback.getByText('Fixture network offline',{exact:true}).waitFor();
   assert.equal(await feedback.locator('#feedback-description').inputValue(),'I need more information about when CP can be spent.');
   await feedback.getByRole('button',{name:'Send Feedback'}).click();
   await feedback.getByText('Thank you! Your feedback was submitted to the SUITS developers.',{exact:true}).waitFor();
   const requests=await page.evaluate(()=>window.__feedbackFixture);
   assert.equal(requests.length,2);assert.equal(requests[0].clientId,requests[1].clientId);
   assert.equal(requests[1].category,'mechanics');assert.equal(requests[1].title,'How does CP work?');
   await feedback.getByRole('button',{name:'Done'}).click();assert.equal(await feedback.isVisible(),false);

   await page.reload();await page.locator('#home[data-account-view=ready]').waitFor();assert.equal(await page.locator('#suits-intro').isVisible(),false);
   // Different account in the same browser must get its own introduction.
   await newAccount('account-two');
   for(let n=1;n<=INTRO_COUNT;n++)await page.locator('[data-intro-next]').click();
   await page.locator('.training-coach').waitFor({state:'visible',timeout:15000});
   assert.match(page.url(),/tutorial=basics&from=intro/);
   const board=async stage=>{await pause(page);const g=await rects(page,['#game','.arena','.hand','.training-coach','.training-coach button','.hand .card','.arena .card']);const all=await page.locator('#game .arena .card,#game .hand .card').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}}));
    assert.ok(g['#game'].w>=(w>=600?Math.min(w*.85,1050):w*.9),JSON.stringify({name,stage,g}));
    assert.ok(g['.training-coach'].bottom<=h+2&&(!g['.training-coach button']||g['.training-coach button'].bottom<=h+2),JSON.stringify({name,stage,g}));assert.ok(all.every(r=>r.w>=30&&r.h>=42&&r.x>=-1&&r.right<=w+1&&r.bottom<=h+2),JSON.stringify({name,stage,g,all}));
    if(w>=600&&g['.hand .card'])assert.ok(g['.hand .card'].w>=75,JSON.stringify({name,stage,g}));
    assert.ok(await page.locator('.arena').evaluate(e=>e.scrollHeight-e.clientHeight<=2),JSON.stringify({name,stage,g}));
    assert.equal(await page.locator('.cp-value:visible').count(),0);
    if(w>=600){assert.equal(await page.locator('body').getAttribute('data-suits-layout'),'tablet');assert.equal(await page.locator('.platform-controller').isVisible(),false)}
    await page.screenshot({path:out+'/'+name+'-training-'+stage+'.png',animations:'disabled'});
   };
   await board('objective');await page.getByRole('button',{name:'Next',exact:true}).click();await board('values');await page.getByRole('button',{name:'Begin',exact:true}).click();
   for(const [i,r] of [3,10,14].entries()){await page.locator('[data-action="play:'+r+'"]').click();await page.waitForFunction(n=>document.querySelectorAll('#field-1 button.card').length===n,i+1);if(i===1)await board('play')}
   await page.getByText('You win the engagement · 27–23').waitFor();await board('result');
   assert.equal(await page.locator('#hp-value-1').innerText(),'11');assert.deepEqual(errors,[]);
   console.log(engine,name,'passed real account claim, intro, return, second account, menu and training');
  }catch(e){await page.screenshot({path:out+'/'+name+'-failure.png',animations:'disabled'}).catch(()=>{});console.error(name,errors,e);failures.push({name,errors,message:String(e)})}
  finally{await page.close()}
 }
 assert.deepEqual(failures,[]);
}finally{await browser.close();server.close()}
