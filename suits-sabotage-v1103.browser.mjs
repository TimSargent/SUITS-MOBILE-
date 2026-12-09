import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{let path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404);res.end();return}res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Test real markup and real adapter in isolation from account login. Do not send any live requests.
 await page.route(base+'/accounts-v070.html',async route=>{let h=readFileSync('accounts-v070.html','utf8');h=h.replace(/<script type="module">[\s\S]*?<\/script>/,'<script type="module">import {mountLiveMenu,paintLiveRecord} from "./suits-live-v110.mjs";const $=id=>document.getElementById(id);for(const id of ["f","e"]){$(id).innerHTML=["Diamonds","Verd","Afton Down","Boffin","Alien Collective","Predator"].map(f=>\'<option value="\'+f+\'">\'+f+\'</option>\').join("")}let active=null,menu;function close(){if(active){$(active+"-drawer").dataset.open="false";$(active+"-drawer").inert=true;$(active).setAttribute("aria-expanded","false");menu.closed(active);active=null}}function open(id){if(active===id){close();return}close();active=id;if(id==="career"||id==="competitive")$(id+"-slot").append($("setup"));if(id==="home-profile"||id==="profile-nav")$(id+"-slot").append($("profile-menu"));menu.showFor(id);$(id+"-drawer").dataset.open="true";$(id+"-drawer").inert=false;$(id).setAttribute("aria-expanded","true")}for(const id of ["career","competitive","home-profile","profile-nav","settings-nav","arsenal","medal-nav"])$(id).onclick=()=>open(id);document.body.dataset.screen="home";$("home").inert=false;menu=mountLiveMenu({open,close,canEnter:()=>true});paintLiveRecord({wins:42,losses:27,draws:0,preferredFaction:"Verd"},{rating:1340,peak:1380,wins:12,losses:8});window.fixtureReady=true;</script>');await route.fulfill({body:h,contentType:'text/html'})});
 await page.goto(base+'/accounts-v070.html');await page.waitForFunction(()=>window.fixtureReady);
 assert.equal(await page.locator('.v11-nav button').count(),4);
 await page.locator('#career').click();assert.equal(await page.locator('#home').getAttribute('data-setup'),'career');assert.equal(await page.locator('#f + .v11-armies button').count(),6);
 await page.locator('#f + .v11-armies [data-option="Verd"]').click();assert.equal(await page.locator('#f').inputValue(),'Verd');
 await page.locator('.v11-options [data-option="overpowered"]').click();assert.equal(await page.locator('#style').inputValue(),'overpowered');
 await page.locator('.v11-match-settings .release-toggle').click();await page.locator('#hp').fill('20');assert.equal(await page.locator('#hp').inputValue(),'20');
 await page.locator('.v11-setup-back').click();await page.locator('.v11-nav [data-page=profile]').click();await page.locator('#settings-nav').click();assert.equal(await page.locator('#settings-nav-drawer').getAttribute('data-open'),'true');
 await page.locator('.v11-profile-service .release-toggle').click();assert.equal(await page.locator('.v11-profile-service .release-toggle').getAttribute('aria-expanded'),'true');assert.match(await page.locator('#v11-profile-record').innerText(),/42–27/);
 await page.locator('.v11-nav [data-page=arsenal]').click();assert.equal(await page.locator('#arsenal-drawer').getAttribute('data-open'),'true');
 // Exercise real styles and production layout adapter using isolated combat DOM, not live accounts.
 for(const width of [320,390,430]){
  await page.setViewportSize({width,height:844});
  await page.evaluate(async()=>{
   const {paintBattle,hudHead}=await import('./suits-live-v110.mjs');const {humanCard}=await import('./battle-ui-v1029.mjs');
   document.body.dataset.screen='combat';document.getElementById('home').hidden=true;const game=document.getElementById('game');game.hidden=false;
   const hud=(i)=>'<div class="panel stat">'+hudHead({side:i?'OPPONENT':'YOU',faction:i?'Diamonds':'Boffin',name:i?'Enemy':'Player',base:10,adviceId:i?null:'test-tip'})+'<div class="row"><span class="hp">15 <small>HP</small></span><span class="cp-value">5 CP</span></div><div class="bar"><i style="width:100%"></i></div><div class="abilities"></div><div class="economy"><span>HAND 5</span><button class="pile-btn">DISCARD 2</button></div></div>';
   const cards=n=>Array.from({length:n},(_,i)=>humanCard(i+2,'Boffin','play:'+i)).join('');
   paintBattle(game,'<div class="table-layout">'+hud(1)+'<div class="panel arena"><h2>Enemy deployment</h2><div class="cards" id="test-enemy">'+cards(3)+'</div><div class="arena-divider v11-intel-rail"><span>ENGAGEMENT</span></div><h2>Your deployment</h2><div class="cards" id="test-own">'+cards(5)+'</div></div>'+hud(0)+'<div class="panel hand"><h2>YOUR HAND</h2><div class="cards" id="test-hand">'+cards(7)+'</div></div></div>',{adviceId:'test-tip',tip:'Save your Ace if you can win without it.'});
  });
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});const initial=await page.locator('#test-enemy .card').first().boundingBox();await page.evaluate(()=>{document.querySelector('.v11-intel-rail').innerHTML='<div class="boffin-intel"><b>Advanced Recon · 5</b><div class="v11-intel-chips"><span>A</span><span>K</span><span>3</span><span>7</span><span>2</span></div></div>'});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const after=await page.locator('#test-enemy .card').first().boundingBox();assert.ok(Math.abs(initial.width-after.width)<1,JSON.stringify({initial,after}));assert.ok(Math.abs(initial.height-after.height)<1,JSON.stringify({initial,after}));
  const result=await page.evaluate(()=>{const rect=e=>e.getBoundingClientRect(),rows=[...document.querySelectorAll('#game .cards')];return {zones:document.querySelectorAll('#game .arena-side').length,tip:rect(document.querySelector('#test-tip')).width,rows:rows.map(row=>{let cards=[...row.children].map(rect);return {ratio:cards.every(c=>Math.abs(c.width/c.height-.72)<.035),overlap:cards.some((x,i)=>i>0&&x.left<cards[i-1].right-.5),inside:cards.every(c=>c.left>=rect(row).left-1&&c.right<=rect(row).right+1)}})}});
  assert.equal(result.zones,2);assert.ok(result.tip>=80,JSON.stringify(result));for(const row of result.rows){assert.ok(row.ratio,JSON.stringify(result));assert.equal(row.overlap,false);assert.ok(row.inside,JSON.stringify(result))}
 }
 assert.deepEqual(errors,[]);
 console.log('Browser: real live markup, home tabs, faction and Carty choices, HP settings, inline profile drawers, service stats and Arsenal passed.');
}finally{await browser.close();server.close()}
