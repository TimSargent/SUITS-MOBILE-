import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const output=process.env.VISUAL_OUTPUT||'platform-previews';
const source=readFileSync('accounts-v070.html','utf8');
const hook=readFileSync('platform-layout-preview/hook.js','utf8');
const marker='</script></body></html>';
assert.ok(source.includes(marker));
const html=source.replace(marker,hook+'\n'+marker);
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{
 const path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');
 res.end(path===resolve('accounts-v070.html')?html:readFileSync(path));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const report=[];
try{
 for(const [kind,width,height,file] of [
  ['compact',390,844,'SUITS-01-Phone.png'],
  ['tablet',768,1024,'SUITS-02-Tablet.png'],
  ['desktop',1600,900,'SUITS-03-Steam-Desktop.png'],
  ['handheld',1280,800,'SUITS-04-Steam-Deck.png']
 ]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',isMobile:false,hasTouch:kind!=='desktop'});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base+'/accounts-v070.html?tutorial=basics&platformPreview='+kind);
  await page.waitForFunction(()=>window.platformPreviewReady===true,{timeout:12000});
  await page.addStyleTag({path:'platform-layout-preview/preview.css'});
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#game img')].map(i=>i.decode()))});
  await page.waitForTimeout(300);
  await page.screenshot({path:output+'/'+file,animations:'disabled'});
  const d=await page.evaluate(()=>{
   const r=e=>{const a=e.getBoundingClientRect();return {x:a.x,y:a.y,w:a.width,h:a.height,bottom:a.bottom}};
   return {viewport:{width:innerWidth,height:innerHeight},arena:r(document.querySelector('.arena')),arenaScroll:document.querySelector('.arena').scrollHeight-document.querySelector('.arena').clientHeight,board:[...document.querySelectorAll('.arena .card')].map(r),hand:[...document.querySelectorAll('.hand .card')].map(r),panels:[...document.querySelectorAll('.table-layout>aside')].map(e=>({name:e.className,rect:r(e),scroll:e.scrollHeight-e.clientHeight})),controller:document.querySelector('.preview-controller')?r(document.querySelector('.preview-controller')):null,font:document.fonts.check('16px "Suits Stencil"'),images:[...document.querySelectorAll('#game img')].map(i=>i.src)};
  });
  report.push({kind,errors,...d});
  console.log(JSON.stringify(report.at(-1)));
  await page.close();
 }
 writeFileSync(output+'/layout-report.json',JSON.stringify(report,null,2));
 for(const d of report){
  assert.equal(d.board.length,6);assert.equal(d.hand.length,3);assert.equal(d.font,true);assert.deepEqual(d.errors,[]);
  assert.ok([...d.board,...d.hand].every(r=>r.w>30&&r.h>48&&r.x>=-1&&r.y>=0&&r.x+r.w<=d.viewport.width+1&&r.bottom<=d.viewport.height+1),JSON.stringify(d));
  assert.ok(d.panels.every(p=>p.rect.h===0||(p.rect.bottom<=d.viewport.height+1&&p.scroll<=2)),JSON.stringify(d));
  if(d.kind==='handheld')assert.ok(d.controller&&d.controller.bottom<=d.viewport.height&&d.hand.every(r=>r.bottom<d.controller.y),JSON.stringify(d));
  assert.ok(d.board.every(r=>r.y>=d.arena.y-1&&r.bottom<=d.arena.bottom+1),JSON.stringify(d));
 }
}finally{await browser.close();server.close()}
