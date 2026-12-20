import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {startTableMatch,tableMatchView,applyTableAction} from './supabase/functions/suits-pvp/tables-engine.mjs';
import {crystal} from './new-races-v1109.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve('.');
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const html=readFileSync('tables-lab.html','utf8');
const anchor='<script type="module">\nimport {createMatchAppearance}';
assert.ok(html.includes(anchor),'Tables application anchor changed');
// Actual styling and battlefield module; no live API, auth, or player data.
const fixtureHTML=html.slice(0,html.indexOf(anchor))+`<script type="module">
import {mountTableBattlefield} from './tables-battlefield.mjs?v=1194';
document.body.classList.add('tables-in-match');document.body.dataset.screen='combat';
document.querySelector('#tables-loading').hidden=true;
const app=document.querySelector('#app');
const battle=mountTableBattlefield(app,{send:async body=>{window.actions.push(body);if(window.nextSnapshot)battle.update(window.nextSnapshot);return true},clock:()=>{},openRules:()=>{},advisorEnabled:()=>true,rankName:n=>n});
window.actions=[];window.draw=s=>battle.update(s);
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
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
 await page.goto(origin+'/fixture.html');
 await page.waitForFunction(()=>typeof window.draw==='function');
 const seats=[{id:'p0',name:'Crystal Test',faction:'Crystalline',active:true,ready:true},{id:'p1',name:'Opponent Test',faction:'Boffin',active:true,ready:true}].map(p=>({...p,player:p.id}));
 let engine=startTableMatch(seats,{now:1000,rng:()=>.1,arsenal:true,careerFlow:true,specialized:true,universal:true});
 const snap=()=>({room:{id:'table-fixture',name:'Fixture',host:'p0',status:'locked'},me:'p0',seats,match:{id:'match-fixture',...tableMatchView(engine,'p0')}});
 assert.equal(engine.phase,'combat');assert.equal(engine.turn,'p0');
 await page.evaluate(s=>window.draw(s),snap());
 assert.equal(await page.locator('.table-battle').getAttribute('data-unified'),'true');
 assert.equal(await page.locator('.table-fog-inline').isVisible(),true);
 assert.equal(await page.locator('dialog[open]').count(),0);
 assert.equal(await page.locator('.table-hand-fixed button.card:enabled').count(),5);
 assert.equal(await page.locator('.table-battle .v11-advice').count(),1);
 // Verify interaction while Dense Fog is active.
 const rank=engine.players[0].hand[0];
 engine=applyTableAction(engine,'p0',{type:'play',rank,version:engine.version},1001);
 await page.evaluate(s=>{window.nextSnapshot=s},snap());
 await page.locator('.table-hand-fixed button.card:enabled').first().click();
 await page.waitForFunction(()=>window.actions.some(x=>x.action==='play'));
 assert.equal(await page.locator('.table-battle .duel-layout .table-slot .card').count(),1);
 // Real growth atlases on the actual UI, across every threshold.
 const growth=snap();growth.match.round=2;growth.match.turn='p0';growth.match.fog.active=false;growth.match.ownHand=[crystal(7,1),crystal(8,1),crystal(10,1)];growth.match.ownLegal=[...growth.match.ownHand];
 await page.evaluate(async()=>{
  const urls=['7-8','8-10','10-12'].map(x=>'./assets/crystalline-first-edition-v1191/growth-'+x+'-v1194.webp');
  for(const url of urls){let img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==1260||img.naturalHeight!==1800)throw Error('Invalid sprite dimensions')}
 });
 await page.evaluate(s=>window.draw(s),growth);
 await page.waitForFunction(()=>document.querySelectorAll('.crystal-morph-layer').length===3,{},{timeout:500});
 assert.equal(await page.locator('.table-hand-fixed .crystal-index-top').allTextContents().then(a=>a.join(',')),'9,10,12');
 const sprite=page.locator('.crystal-morph-layer').first();
 const first=await sprite.evaluate(n=>getComputedStyle(n).backgroundPosition);
 await page.waitForTimeout(160);
 const second=await sprite.evaluate(n=>getComputedStyle(n).backgroundPosition);
 assert.notEqual(first,second,'The stepped exposure must advance');
 await page.waitForTimeout(850);
 assert.equal(await page.locator('.crystal-morph-layer').count(),0);
 await page.evaluate(s=>window.draw(s),growth);
 assert.equal(await page.locator('.crystal-morph-layer').count(),0,'Polling must not replay growth');
 await page.emulateMedia({reducedMotion:'reduce'});
 growth.match.round=3;
 await page.evaluate(s=>window.draw(s),growth);
 assert.equal(await page.locator('.crystal-morph-layer').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Tables duel: real renderer, fog, deployment, all three growth transitions, no replay, reduced motion all pass.');
}finally{await browser.close();await new Promise(r=>server.close(r))}
