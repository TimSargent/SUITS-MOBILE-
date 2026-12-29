import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

const source=readFileSync('accounts-v070.html','utf8');
const dialog=source.match(/<dialog id="suits-intro"[\s\S]*?<\/dialog>/)[0];
const hook=source.slice(source.indexOf('let welcomeIntro=null;'),source.indexOf('\nfunction openOnboarding()'));
const css=[...source.matchAll(/<style(?:\s[^>]*)?>[\s\S]*?<\/style>|<link\s[^>]*rel="stylesheet"[^>]*>/g)].map(x=>x[0]).join('\n');
const fixture='<!doctype html><html class="suits-stencil"><head><meta name="viewport" content="width=device-width,initial-scale=1">'+css+'</head><body data-screen="home" class="suits-v11"><main id="home" data-account-view="pending" inert><h1>SUITS main menu</h1><button id="home-control">Main menu action</button><dialog id="ability-store" open hidden>Inline Arsenal</dialog></main><dialog id="real-modal"><button id="close-real-modal">Close</button></dialog>'+dialog+'<script type="module">'+
`import {mountFirstLoginIntro} from '/first-login-intro-v1220.mjs';
import {introSeen,markIntroSeen,mergeIntroSeen,shouldOpenIntro} from '/first-login-intro-state-v1220.mjs';
const $=id=>document.getElementById(id),storage=localStorage;
let home=true,accountReady=false,profile={},persisted=false;
const syncCloud={sync(p){localStorage.setItem('fixture.cloud.'+p.accountUid,JSON.stringify(p));return Promise.resolve()},flush(){return Promise.resolve()}};
function save(p){localStorage.setItem('fixture.local.'+p.accountUid,JSON.stringify(p));return true}
${hook}
window.__introFixture={ready(uid,opts={}){profile=opts.cloud??JSON.parse(localStorage.getItem('fixture.cloud.'+uid)||'null')??{accountUid:uid};accountReady=opts.ready!==false;home=opts.home!==false;document.body.dataset.screen=home?'home':'combat';$('home').inert=!accountReady;$('home').dataset.accountView=accountReady?'ready':'pending';showFirstLoginIntro();},logout(){closeFirstLoginIntro();accountReady=false;profile={};$('home').inert=true;},profile:()=>profile};</script></body></html>`;
const types={'.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/fixture'){res.setHeader('Content-Type','text/html');return res.end(fixture)}
 // Training redirect is verified without starting a real account or match.
 if(pathname==='/accounts-v070.html'&&new URL(req.url,'http://localhost').searchParams.get('from')==='intro'){res.setHeader('Content-Type','text/html');return res.end('<h1>Training route</h1>')}
 const p=resolve('.','.'+pathname);if(!p.startsWith(resolve('.')+'/')||!existsSync(p)||!statSync(p).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(readFileSync(p));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const engine=process.env.VISUAL_ENGINE||'chromium',out=process.env.VISUAL_OUTPUT||'intro-visual-results';
let browser;
try{
 browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
 mkdirSync(out,{recursive:true});
 for(const size of [{width:390,height:844},{width:375,height:667},{width:430,height:932}]){
  const page=await browser.newPage({viewport:size,isMobile:true,hasTouch:true,reducedMotion:'reduce'}),errors=[],external=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():(external.push(r.request().url()),r.abort()));
  await page.goto(base+'/fixture');await page.waitForFunction(()=>!!window.__introFixture);
  const ready=(uid,opts={})=>page.evaluate(({uid,opts})=>window.__introFixture.ready(uid,opts),{uid,opts});
  const modal=page.locator('#suits-intro');
  assert.equal(await modal.isVisible(),false);
  await ready('new',{ready:false});assert.equal(await modal.isVisible(),false);
  await ready('new',{home:false});assert.equal(await modal.isVisible(),false);
  await page.locator('#real-modal').evaluate(d=>d.showModal());
  await ready('new');assert.equal(await modal.isVisible(),false,'genuine modal defers welcome');
  await page.locator('#real-modal').evaluate(d=>d.close());await modal.waitFor();
  const check=async n=>{
   assert.equal(await modal.getAttribute('data-step'),String(n));
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#suits-intro img')].map(img=>img.decode()));});
   const d=await page.evaluate(()=>{
    const get=e=>{const r=e.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
    const a=document.querySelector('#suits-intro'),body=a.querySelector('.intro-body'),footer=a.querySelector('.intro-foot');
    return {viewport:innerHeight,vw:innerWidth,dialog:get(a),footer:get(footer),body:get(body),scroll:body.scrollHeight-body.clientHeight,horiz:body.scrollWidth-body.clientWidth,art:[...a.querySelectorAll('.card')].map(get),collector:a.querySelector('.intro-collector')?get(a.querySelector('.intro-collector')):null,muted:[...a.querySelectorAll('.intro-copy-muted')].map(e=>getComputedStyle(e).backgroundColor),font:document.fonts.check('16px "Suits Stencil"'),controls:[...footer.querySelectorAll('button:not([hidden])')].map(get),progress:a.querySelectorAll('.intro-track span').length};
   });
   if(n===5){
    assert.equal(await modal.locator('.intro-copy').count(),3);
    assert.match(await modal.locator('.intro-copy').first().innerText(),/After each engagement \(except the final one\), players normally earn 5 CP, regardless of who wins/);
    assert.match(await modal.locator('.intro-copy').last().innerText(),/Explore the Arsenal/);
   }
   assert.equal(d.progress,6);assert.equal(d.font,true);assert.ok(d.horiz<=2,JSON.stringify(d));assert.ok(d.footer.bottom<=d.viewport+1&&d.controls.every(r=>r.height>=44&&r.bottom<=d.viewport+1),JSON.stringify(d));
   assert.ok(d.art.every(r=>r.width>=30&&r.left>=-2&&r.right<=d.vw+2),JSON.stringify(d));
   assert.ok(d.muted.every(x=>x==='rgba(0, 0, 0, 0)'||x==='transparent'),JSON.stringify(d));
   if(d.collector)assert.ok(d.art.every(r=>r.left>=d.collector.left-1&&r.right<=d.collector.right+1),JSON.stringify(d));
   if(size.height>=844)assert.ok(d.scroll<=2,JSON.stringify({size,n,problem:'content scrolls on full-size phone',d}));
   // Compact phones may scroll vertically but can always reach the final content
   // while the bottom buttons remain in view.
   if(d.scroll>2){await modal.locator('.intro-body').evaluate(e=>e.scrollTop=e.scrollHeight);assert.ok(await modal.locator('.intro-body').evaluate(e=>e.scrollHeight-e.clientHeight-e.scrollTop<=2));await modal.locator('.intro-body').evaluate(e=>e.scrollTop=0)}
   await page.screenshot({path:resolve(out,engine+'-'+size.width+'-'+n+'.png'),animations:'disabled'});
  };
  for(let n=1;n<=6;n++){await check(n);if(n<6)await modal.getByRole('button',{name:'Continue',exact:true}).click()}
  await modal.getByRole('button',{name:'Back',exact:true}).click();assert.equal(await modal.getAttribute('data-step'),'5');
  await modal.getByRole('button',{name:'Continue',exact:true}).click();
  await modal.getByRole('button',{name:'Begin training'}).click();await page.getByRole('heading',{name:'Training route'}).waitFor();
  assert.match(page.url(),/tutorial=basics&from=intro/);
  await page.goto(base+'/fixture');await page.waitForFunction(()=>!!window.__introFixture);await ready('new');assert.equal(await modal.isVisible(),false,'completed account must not repeat');
  await ready('different');await modal.waitFor();await modal.getByRole('button',{name:'Skip'}).click();assert.equal(await modal.isVisible(),false);await ready('different');assert.equal(await modal.isVisible(),false,'skipped account must not repeat');
  await ready('cloud-device',{cloud:{accountUid:'cloud-device',introSeenV1:true}});assert.equal(await modal.isVisible(),false,'cloud flag honored');
  await page.goto(base+'/fixture?intro=1');await page.waitForFunction(()=>!!window.__introFixture);await ready('new');await modal.waitFor();assert.equal(new URL(page.url()).searchParams.has('intro'),false);await page.evaluate(()=>window.__introFixture.logout());assert.equal(await modal.isVisible(),false);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await page.close();console.log(engine,size,'passed all six screens, gating, completion, skip, account-switch and replay');
 }
}finally{await browser?.close();server.close()}
