import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium',output=process.env.VISUAL_OUTPUT||'/tmp/basic-training-screens';
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{
 const path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
 mkdirSync(output,{recursive:true});
 for(const size of [{width:390,height:844},{width:375,height:667},{width:430,height:932}]){
  const page=await browser.newPage({viewport:size,reducedMotion:size.width===390?'no-preference':'reduce',isMobile:true,hasTouch:true});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();if(u.startsWith(base))return r.continue();external.push({method:r.request().method(),url:u});return r.abort()});
  if(size.width===375)await page.addInitScript(()=>localStorage.setItem('suits.card.print','large'));
  await page.goto(base+'/academy-v080.html');
  await page.locator('summary').filter({hasText:'Command Points'}).click();
  const cpGuide=page.locator('details').filter({has:page.locator('summary').filter({hasText:'Command Points'})});
  assert.match(await cpGuide.innerText(),/After each engagement \(except the final one\), players normally earn 5 CP, regardless of who wins/);
  assert.match(await cpGuide.innerText(),/Each faction has its own unique abilities/);
  await cpGuide.locator('summary').click();
  await page.getByRole('link',{name:'Start guided training'}).click();
  await page.locator('.training-coach').waitFor({timeout:15000});
  assert.equal(await page.locator('html').getAttribute('data-card-print'),size.width===375?'large':'standard');
  const check=async(stage)=>{
   // Wait for the real artwork, webfont and finite deployment flights to settle.
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#game img')].map(img=>img.decode()))});
   await page.waitForTimeout(300);
   const d=await page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}};return {vh:innerHeight,arena:rect(document.querySelector('.arena')),arenaScroll:document.querySelector('.arena').scrollHeight-document.querySelector('.arena').clientHeight,board:[...document.querySelectorAll('#game .arena .card')].map(rect),hand:[...document.querySelectorAll('#game .hand .card')].map(rect),coach:rect(document.querySelector('.training-coach')),button:document.querySelector('.training-coach button')?rect(document.querySelector('.training-coach button')):null,cp:[...document.querySelectorAll('.cp-value')].some(e=>e.getBoundingClientRect().height>0),font:document.fonts.check('16px "Suits Stencil"')}});
   assert.equal(d.cp,false,'CP visible');assert.equal(d.board.length,6,'six production battlefield slots');
   assert.ok(['result','result2','done'].includes(stage)?d.hand.length===0:d.hand.length>=2,'correct hand visibility');
   assert.ok([...d.board,...d.hand,d.coach,...(d.button?[d.button]:[])].every(r=>r.h>0&&r.bottom<=d.vh+2),JSON.stringify({stage,size,d}));
   assert.ok(d.board.every(r=>r.h>=48&&r.w>=30),'field card size');
   assert.ok(d.board.every(r=>r.y>=d.arena.y-1&&r.bottom<=d.arena.bottom+1&&r.x>=d.arena.x-1&&r.x+r.w<=d.arena.x+d.arena.w+1),JSON.stringify({stage,size,problem:'card clipped by arena',d}));
   assert.ok(d.arenaScroll<=2,JSON.stringify({stage,size,problem:'arena scroll',d}));
   assert.equal(d.font,true,'official stencil font loaded');
   await page.screenshot({path:output+'/'+engine+'-'+size.width+'-'+stage+'.png',animations:'disabled'});
  };
  await check('intro');await page.getByRole('button',{name:'Next',exact:true}).click();await check('values');
  await page.getByRole('button',{name:'Begin',exact:true}).click();await check('play');
  assert.equal(await page.locator('#game .training-target').count(),1);
  assert.equal(await page.locator('#game .hand .card:not([disabled])').count(),1);
  for(const [i,r] of [3,10,14].entries()){
   await page.locator('[data-action="play:'+r+'"]').click();
   await page.waitForFunction(n=>document.querySelectorAll('#field-1 button.card').length===n,i+1);
   if(i<2)await check('guided-'+(i+1));
  }
  await page.getByText('You win the engagement · 27–23').waitFor();assert.equal(await page.locator('#hp-value-1').innerText(),'11');await check('result');
  await page.getByRole('button',{name:'Draw next hand'}).click();assert.equal(await page.locator('.hand .cards .card').count(),5);await check('refill');
  await page.getByRole('button',{name:'Play',exact:true}).click();
  for(const [i,r] of [2,11,13].entries()){
   await page.locator('[data-action="play:'+r+'"]').click();
   await page.waitForFunction(n=>document.querySelectorAll('#field-0 button.card').length===n,i+1);
   if(i<2){await page.waitForFunction(n=>document.querySelectorAll('#field-1 button.card').length===n,i+2);await check('practice-'+(i+1))}
  }
  await check('result2');await page.getByRole('button',{name:'Finish lesson'}).click();await page.locator('.result-training').waitFor({state:'visible'});assert.equal(await page.locator('#game .arena').count(),0);await page.getByRole('button',{name:'Play your first match'}).waitFor();assert.ok(await page.locator('.result-training .training-coach').evaluate(el=>{const r=el.getBoundingClientRect();return el.scrollWidth<=el.clientWidth+1&&el.querySelector('p').getBoundingClientRect().width>=r.width*.8&&[...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().width>=r.width*.8&&b.getBoundingClientRect().height>=44)}),'Training completion uses readable full-width actions');await page.screenshot({path:output+'/'+engine+'-'+size.width+'-done.png',animations:'disabled'});assert.match(await page.locator('.training-coach').innerText(),/This basic drill skips CP. After each engagement/);
  await page.getByRole('button',{name:'Return',exact:true}).click();await page.getByRole('link',{name:'Start guided training'}).waitFor();
  assert.deepEqual(errors,[]);assert.ok(!external.some(r=>/matchCollectibles|saveReplay|soloAttempt/i.test(r.url)),JSON.stringify(external));
  await page.close();console.log(engine,size,'passed');
 }
}finally{await browser?.close();server.close()}
