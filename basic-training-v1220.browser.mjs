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
  const page=await browser.newPage({viewport:size,reducedMotion:'reduce',isMobile:true,hasTouch:true});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();if(u.startsWith(base))return r.continue();external.push({method:r.request().method(),url:u});return r.abort()});
  await page.goto(base+'/academy-v080.html');
  await page.getByRole('link',{name:'Start guided training'}).click();
  await page.locator('.training-coach').waitFor({timeout:15000});
  const check=async(stage)=>{
   const d=await page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}};return {vh:innerHeight,arena:rect(document.querySelector('.arena')),board:[...document.querySelectorAll('#game .arena .card')].map(rect),hand:[...document.querySelectorAll('#game .hand .card')].map(rect),coach:rect(document.querySelector('.training-coach')),button:document.querySelector('.training-coach button')?rect(document.querySelector('.training-coach button')):null,cp:[...document.querySelectorAll('.cp-value')].some(e=>e.getBoundingClientRect().height>0),font:document.fonts.check('16px "Suits Stencil"')}});
   assert.equal(d.cp,false,'CP visible');assert.equal(d.board.length,6,'six production battlefield slots');
   assert.ok(d.hand.length>=2,'hand preserved');
   assert.ok([...d.board,...d.hand,d.coach,...(d.button?[d.button]:[])].every(r=>r.h>0&&r.bottom<=d.vh+2),JSON.stringify({stage,size,d}));
   assert.ok(d.board.every(r=>r.h>=48&&r.w>=30),'field card size');
   await page.screenshot({path:output+'/'+engine+'-'+size.width+'-'+stage+'.png'});
  };
  await check('intro');await page.getByRole('button',{name:'Next',exact:true}).click();await check('values');
  await page.getByRole('button',{name:'Begin engagement'}).click();await check('play');
  assert.equal(await page.locator('#game .training-target').count(),1);
  assert.equal(await page.locator('#game .hand .card:not([disabled])').count(),1);
  for(const r of [3,10,14]){await page.locator('[data-action="play:'+r+'"]').click();await page.waitForTimeout(300)}
  await page.getByText('You win the engagement · 27–23').waitFor();assert.equal(await page.locator('#hp-value-1').innerText(),'11');await check('result');
  await page.getByRole('button',{name:'Draw next hand'}).click();assert.equal(await page.locator('.hand .cards .card').count(),5);await check('refill');
  await page.getByRole('button',{name:'Your turn to practice'}).click();
  for(const r of [2,11,13]){await page.locator('[data-action="play:'+r+'"]').click();await page.waitForTimeout(300)}
  await check('result2');await page.getByRole('button',{name:'Finish lesson'}).click();await check('done');
  await page.getByRole('button',{name:'Back to Training Academy'}).click();await page.getByRole('link',{name:'Start guided training'}).waitFor();
  assert.deepEqual(errors,[]);assert.ok(!external.some(r=>/matchCollectibles|saveReplay|soloAttempt/i.test(r.url)),JSON.stringify(external));
  await page.close();console.log(engine,size,'passed');
 }
}finally{await browser?.close();server.close()}
