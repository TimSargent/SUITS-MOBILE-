// Isolated rendering exercise with production card assets and renderers, no network service.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const css=['battle-ui-v1029.css','suits-stencil-v1033.css','suits-live-v110.css','faction-emblems-v1112.css','diamonds-collector-v1165.css','crystalline-cards-v1191.css','collective-cards-v1199.css','card-print-standard-v1201.css','card-print-preference-v1239.css'];
const fixture='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">'+css.map(x=>'<link rel="stylesheet" href="/'+x+'">').join('')+`<style>
html,body{margin:0;background:#131416;color:white}
.matrix{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:12px;justify-items:center}
.matrix>.card{position:relative!important;width:var(--test-w)!important;height:auto!important;max-height:none!important;aspect-ratio:18/25!important;opacity:1!important}
</style></head><body><main><div id="game" class="matrix"></div><div id="collection" class="matrix"></div></main><script type="module">
import {humanCard} from '/diamonds-collector-v1165.mjs';
import {alienCard} from '/battle-cards-v1150.mjs';
import {raceCard} from '/crystalline-cards-v1191.mjs';
import {crystal} from '/new-races-v1109.mjs';
import {factionEmblem} from '/faction-emblems-v1113.mjs';
import {installCardPrintPreference} from '/card-print-preference-v1239.mjs';
const cards=[...['Boffin','Diamonds','Verd','Afton Down'].flatMap(f=>[10,11,12,13,14].map(r=>humanCard(r,f))),alienCard(103),alienCard(106),alienCard(108),raceCard(crystal(12,3)),raceCard(crystal(10,3)),raceCard(308),'<button class="card predator-card" disabled><span class="corner">12</span><span class="pip"><strong>12</strong><i>'+factionEmblem('Predator')+'</i></span></button>'];
document.querySelector('.matrix').innerHTML=cards.join('');
document.querySelector('#collection').innerHTML=humanCard(10,'Diamonds');
window.printPreference=installCardPrintPreference();
</script></body></html>`;
const mime={'.mjs':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/fixture'){res.setHeader('Content-Type','text/html');return res.end(fixture)}const path=resolve('.','.'+u.pathname);if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(readFileSync(path))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;let browser;
mkdirSync('qa-artifacts',{recursive:true});
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const width of [320,390,768,1180]){
  const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'/fixture');await p.waitForFunction(()=>window.printPreference?.get);
  await p.evaluate(async w=>{document.documentElement.style.setProperty('--test-w',w+'px');await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))},width===320?44:width===390?75:100);
  const metrics=()=>p.evaluate(()=>[...document.querySelectorAll('.card')].map(c=>{const b=c.getBoundingClientRect(),frame=c.querySelector('.suits-print-frame'),corners=[...c.querySelectorAll('.suits-print-value')],rank=c.querySelector('.suits-print-corner'),symbol=c.querySelector('.suits-print-symbol');return {w:b.width,h:b.height,rank:rank?parseFloat(getComputedStyle(rank).fontSize):null,symbol:symbol?parseFloat(getComputedStyle(symbol).width):null,art:c.querySelector('img')?.getAttribute('src'),markup:c.innerHTML,clip:corners.some(e=>{const r=e.getBoundingClientRect();return r.left<b.left-1||r.right>b.right+1||r.top<b.top-1||r.bottom>b.bottom+1}),legacy:frame?null:getComputedStyle(c.querySelector('.corner')).scale}}));
  const standard=await metrics();await p.screenshot({path:'qa-artifacts/print-'+width+'-standard.png',fullPage:true});
  await p.evaluate(()=>window.printPreference.set('large'));const large=await metrics();
  assert.equal(large.length,28);
  for(let i=0;i<large.length;i++){const a=standard[i],b=large[i];assert.equal(a.w,b.w);assert.equal(a.h,b.h);assert.equal(a.art,b.art);assert.equal(a.markup,b.markup);if(i===large.length-1){assert.equal(a.rank,b.rank);continue}if(a.rank!==null){assert.ok(Math.abs(b.rank/a.rank-1.75)<.04,JSON.stringify({a:a.rank,b:b.rank,width,i}));assert.ok(Math.abs(b.symbol/a.symbol-1.75)<.04);assert.equal(b.clip,false,'clipped rank '+i+' width '+width)}else assert.equal(b.legacy,'1.75')}
  await p.screenshot({path:'qa-artifacts/print-'+width+'-large.png',fullPage:true});
  await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.cardPrint==='large');
  assert.deepEqual(errors,[]);await p.close();console.log('Card print',width,'passed');
 }
}finally{await browser?.close();await new Promise(r=>server.close(r))}
