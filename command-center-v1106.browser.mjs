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
 for(const width of [320,390,430]){await page.setViewportSize({width,height:844});await page.evaluate(()=>document.fonts.ready);const result=await page.evaluate(()=>{const r=id=>document.getElementById(id).getBoundingClientRect();const c=r('career'),update=r('refresh-game'),header=document.querySelector('.v11-header').getBoundingClientRect();return {left:c.left,right:innerWidth-c.right,updateRight:update.right,headerRight:header.right,scroll:document.documentElement.scrollWidth,width:innerWidth}});assert.ok(Math.abs(result.left-result.right)<2,JSON.stringify(result));assert.ok(result.updateRight<=result.headerRight+1,JSON.stringify(result));assert.ok(result.scroll<=result.width+1,JSON.stringify(result))}
 await page.locator('.v116-dots button').nth(1).click();assert.match(await page.locator('.v116-title').innerText(),/Command Center/);await page.locator('.v116-banner').click();assert.ok(await page.locator('.v116-news').isVisible());await page.locator('.v116-news button').click();await page.locator('.v116-dots button').nth(3).click();assert.match(await page.locator('.v116-tag').innerText(),/TACTICAL BRIEF/);
 await page.setViewportSize({width:390,height:844});
 await page.locator('#career').click();assert.equal(await page.locator('#home').getAttribute('data-setup'),'career');assert.equal(await page.locator('#f + .v11-armies button').count(),6);
 await page.locator('#f + .v11-armies [data-option="Verd"]').click();assert.equal(await page.locator('#f').inputValue(),'Verd');
 await page.locator('.v11-options [data-option="overpowered"]').click();assert.equal(await page.locator('#style').inputValue(),'overpowered');
 await page.locator('.v11-match-settings .release-toggle').click();await page.locator('#hp').fill('20');assert.equal(await page.locator('#hp').inputValue(),'20');
 await page.locator('.v11-setup-back').click();await page.locator('.v11-nav [data-page=profile]').click();await page.locator('#settings-nav').click();assert.equal(await page.locator('#settings-nav-drawer').getAttribute('data-open'),'true');
 await page.locator('.v11-profile-service .release-toggle').click();assert.equal(await page.locator('.v11-profile-service .release-toggle').getAttribute('aria-expanded'),'true');assert.match(await page.locator('#v11-profile-record').innerText(),/42–27/);
 await page.locator('.v11-nav [data-page=arsenal]').click();assert.equal(await page.locator('#arsenal-drawer').getAttribute('data-open'),'true');
 assert.deepEqual(errors,[]);
 console.log('Browser: real live markup, home tabs, faction and Carty choices, HP settings, inline profile drawers, service stats and Arsenal passed.');
}finally{await browser.close();server.close()}
