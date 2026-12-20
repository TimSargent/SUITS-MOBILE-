import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {startTableMatch,tableMatchView,applyTableAction,advanceTableClock} from './supabase/functions/suits-pvp/tables-engine.mjs';
import {crystal} from './new-races-v1109.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve('.');
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const html=readFileSync('tables-lab.html','utf8');
const anchor='<script type="module">\nimport {createMatchAppearance}';
assert.ok(html.includes(anchor),'Tables application anchor changed');
// Actual styling and battlefield module; no live API, auth, or player data.
const fixtureHTML=html.slice(0,html.indexOf(anchor))+`<script type="module">
import {mountTableBattlefield} from './tables-battlefield.mjs?v=1195';
document.body.classList.add('tables-in-match');document.body.dataset.screen='combat';
document.querySelector('#tables-loading').hidden=true;
const app=document.querySelector('#app');
const battle=mountTableBattlefield(app,{send:async body=>{window.actions.push(body);if(window.nextSnapshot)battle.update(window.nextSnapshot);return true},clock:()=>{document.querySelector('#match-clock').textContent=window.clockText||'14s'},openRules:()=>{},advisorEnabled:()=>true,rankName:n=>n+' [Skill 1 · Unranked]'});
window.actions=[];window.clockText='14s';window.draw=s=>battle.update(s);
</script></body></html>`;
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/fixture.html'){res.setHeader('Content-Type','text/html');res.end(fixtureHTML);return}
 const p=resolve(root,'.'+decodeURIComponent(url.pathname));
 if(!p.startsWith(root+'/')||!existsSync(p)||!statSync(p).isFile()){res.writeHead(404).end();return}
 res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(readFileSync(p));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});

try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'no-preference',isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
 await page.goto(origin+'/fixture.html');await page.waitForFunction(()=>typeof window.draw==='function');
 const seats=[['The Avador','Crystalline'],['Josh','Crystalline'],['NoelenMun','Afton Down'],['Law and order','Diamonds']].map(([name,faction],i)=>({id:'p'+i,player:'p'+i,name,faction,active:true,ready:true}));
 let engine=startTableMatch(seats,{now:1000,rng:()=>.1,arsenal:true,careerFlow:true,specialized:true,universal:true}),now=1000;
 const snap=()=>({room:{id:'preview-table',name:"Josh's Table",host:'p1',status:'locked'},me:'p0',seats,match:{id:'preview-match',...tableMatchView(engine,'p0')}});
 const draw=async seconds=>page.evaluate(({s,seconds})=>{window.clockText=seconds+'s';window.draw(s)}, {s:snap(),seconds});
 const folder='tables-review';mkdirSync(folder,{recursive:true});
 async function shot(filename){
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({path:folder+'/'+filename,animations:'disabled',type:'png'});
 }
 await draw(14);await shot('SUITS-Tables-01-Choose-Target.png');
 await page.getByRole('button',{name:'Target NoelenMun',exact:true}).click();
 await shot('SUITS-Tables-02-Target-Selected.png');
 engine=applyTableAction(engine,'p0',{type:'target',target:'p2',version:engine.version},++now);
 await page.evaluate(s=>window.nextSnapshot=s,snap());
 await page.getByRole('button',{name:'Lock target: NoelenMun'}).click();
 await page.waitForFunction(()=>document.querySelector('.table-battle').dataset.focus==='true');
 await draw(10);await shot('SUITS-Tables-03-Target-Locked.png');
 for(let i=1;i<seats.length;i++)engine=applyTableAction(engine,'p'+i,{type:'target',target:i===2?'p3':'p0',version:engine.version},++now);
 assert.equal(engine.phase,'combat');
 for(let i=0;i<4;i++){const actor=engine.turn,p=engine.players.find(x=>x.id===actor),rank=p.hand[0];engine=applyTableAction(engine,actor,{type:'play',rank,version:engine.version},++now);}
 await draw(14);await shot('SUITS-Tables-04-Focused-Combat.png');
 assert.deepEqual(errors,[]);
 // Include an encoded lossless copy in the job log as a transfer fallback.
 for(const filename of ['SUITS-Tables-01-Choose-Target.png','SUITS-Tables-02-Target-Selected.png','SUITS-Tables-03-Target-Locked.png','SUITS-Tables-04-Focused-Combat.png']){
  const encoded=readFileSync(folder+'/'+filename).toString('base64');
  console.log('SCREENSHOT_START '+filename+' '+encoded.length);
  for(let i=0;i<encoded.length;i+=8000)console.log('SCREENSHOT_DATA '+encoded.slice(i,i+8000));
  console.log('SCREENSHOT_END '+filename);
 }
 console.log('Captured four actual v1.1.95 Tables render states.');
}finally{await browser.close();await new Promise(r=>server.close(r))}
