import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=createServer((req,res)=>{let path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404);res.end();return}res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Real markup and the current production menu adapter; no live account requests.
 await page.route('**/*',async route=>{if(!route.request().url().startsWith(base+'/'))return route.abort();return route.continue()});
 await page.route(base+'/accounts-v070.html',async route=>{
  let html=readFileSync('accounts-v070.html','utf8');
  const fixture=`<script type="module">
  import {mountLiveMenu,paintLiveRecord} from './suits-live-v1180.mjs';
  const $=id=>document.getElementById(id);
  const profile={wins:42,losses:27,draws:0,preferredFaction:'Diamonds',history:[],xp:1024};
  let deck=null,active=null,menu;
  for(const id of ['f','e']) $(id).innerHTML=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator'].map(f=>'<option value="'+f+'">'+f+'</option>').join('');
  $('home-profile-copy').innerHTML='<div class="row v1180-player-line"><strong>QA Commander</strong><small>LVL 2</small></div><small class="v1180-player-rank">Recruit</small><div class="v1180-player-xp"><div class="xp-track"><i style="width:40%"></i></div><small>200 / 500 XP</small></div>';
  function close(){if(active){const id=active;active=null;$(id+'-drawer').dataset.open='false';$(id+'-drawer').inert=true;$(id).setAttribute('aria-expanded','false');menu?.closed(id)}}
  function open(id){if(active===id){close();return}close();active=id;if(id==='career'||id==='competitive')$(id+'-slot').append($('setup'));if(id==='profile-nav')$(id+'-slot').append($('profile-menu'));menu.showFor(id);$(id+'-drawer').dataset.open='true';$(id+'-drawer').inert=false;$(id).setAttribute('aria-expanded','true')}
  for(const id of ['career','competitive','home-profile','profile-nav','settings-nav','arsenal','medal-nav','cloud-nav','customization-nav','dev-room-nav','sign-out'])$(id).onclick=()=>open(id);
  document.body.dataset.screen='home';$('home').inert=false;
  menu=mountLiveMenu({open,close,canEnter:()=>true,getProfile:()=>profile,getActiveDeck:()=>deck,onCommand:item=>{window.commandId=item.id}});
  window.setDeck=(f,name)=>{deck={id:'starter:'+f,faction:f,name};menu.refreshDeck()};window.finishRestore=()=>{deck={id:'starter:Diamonds',name:'Diamonds',faction:'Diamonds'};menu.refreshDeck();$('home').dataset.accountView='ready'};
  paintLiveRecord(profile,{rating:1340,peak:1380,wins:12,losses:8});
  window.suitsLaunchReady?.();window.fixtureReady=true;
  </script>`;
  html=html.replace(/<script type="module">[\s\S]*?<\/script>/,fixture);
  await route.fulfill({body:html,contentType:'text/html'})
 });
 await page.goto(base+'/accounts-v070.html');await page.waitForFunction(()=>window.fixtureReady);
 assert.ok(!(await page.locator('#home').isVisible()));assert.ok(!(await page.locator('.v1180-art-front').isVisible()));assert.match(await page.locator('.v1180-hero-loadout').textContent(),/Loadout unavailable/);await page.evaluate(()=>window.finishRestore());const nav=page.locator('.v11-nav');
 assert.deepEqual(await nav.locator('button').allTextContents(),['Play','Collection','Arsenal','Profile']);
 assert.equal(await nav.locator('[data-page=play]').getAttribute('aria-current'),'page');
 assert.equal(await page.locator('.v1180-profile-quick strong').innerText(),'QA Commander');
 assert.equal((await page.locator('.v1180-hero-loadout').textContent()).toUpperCase(),'DIAMONDS');
 await page.waitForFunction(()=>document.querySelector('.v1180-art-front').naturalWidth>0);
 assert.ok((await page.locator('.v1180-tables a').getAttribute('href')).includes('tables-lab.html'));
 assert.ok(await page.locator('.v1180-daily').isVisible());await page.locator('.v1180-daily').click();assert.equal(await page.evaluate(()=>window.commandId),'daily');
 assert.equal(await page.locator('.v1180-briefings').getAttribute('open'),null);await page.locator('.v1180-briefings summary').click();assert.ok(await page.locator('.v116-banner').isVisible());await page.locator('.v1180-briefings summary').click();
 assert.ok(!(await page.locator('.version-tools').isVisible()));await page.evaluate(()=>window.scrollTo(0,0));
 await page.locator('#career').click();assert.equal(await page.locator('#home').getAttribute('data-setup'),'career');assert.ok(await page.locator('#setup').isVisible());assert.ok(!(await page.locator('.v1180-daily').isVisible()));
 await page.locator('.v11-options [data-option="overpowered"]').click();assert.equal(await page.locator('#style').inputValue(),'overpowered');
 await page.locator('.v11-match-settings .release-toggle').click();await page.locator('#hp').fill('20');assert.equal(await page.locator('#hp').inputValue(),'20');
 await page.locator('.v11-setup-back').click();assert.ok(!(await page.locator('#career-drawer').isVisible()));assert.ok(await page.locator('#career').isVisible());const afterClose=await page.locator('#career').boundingBox();assert.ok(afterClose&&afterClose.height>0);
 await nav.locator('[data-page=collection]').click();assert.equal(await page.locator('#home').getAttribute('data-page'),'collection');
 assert.ok((await page.locator('#collection-link').getAttribute('href')).includes('collection-v1165.html'));
 assert.ok((await page.locator('#trading-nav').getAttribute('href')).includes('trading-table-v1176.html'));
 await page.locator('#home-profile').click();assert.equal(await page.locator('#home-profile-drawer').getAttribute('data-open'),'true');assert.equal(await page.locator('#deck-nav-slot').count(),1);
 assert.equal(await page.locator('#profile-menu').evaluate(el=>el.closest('.match-drawer-inner').id),'profile-nav-slot');
 await page.evaluate(()=>window.setDeck('Boffin','Boffin test'));assert.match(await page.locator('#active-deck-summary').innerText(),/Boffin test/);
 await nav.locator('[data-page=play]').click();assert.equal((await page.locator('.v1180-hero-loadout').textContent()).toUpperCase(),'BOFFIN TEST');assert.ok(!(await page.locator('.v1180-art-front').isVisible()));assert.ok(await page.locator('.v1180-hero-emblem').isVisible());
 await page.locator('.v1180-profile-quick').click();assert.equal(await page.locator('#home').getAttribute('data-page'),'profile');assert.ok(await page.locator('.version-tools').isVisible());
 await page.locator('#settings-nav').click();assert.equal(await page.locator('#settings-nav-drawer').getAttribute('data-open'),'true');
 await page.locator('.v11-profile-service .release-toggle').click();assert.match(await page.locator('#v11-profile-record').innerText(),/42–27/);
 await page.locator('#v11-full-service').click();assert.equal(await nav.locator('[data-page=profile]').getAttribute('aria-current'),'page');assert.ok(await page.locator('#medal-nav-drawer').isVisible());
 await nav.locator('[data-page=arsenal]').click();assert.equal(await page.locator('#arsenal-drawer').getAttribute('data-open'),'true');
 await nav.locator('[data-page=play]').click();await page.evaluate(()=>window.setDeck('Diamonds','Diamonds'));
 for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width)}
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));const academy=await page.locator('#rules-nav').boundingBox(),dock=await nav.boundingBox();assert.ok(academy&&dock&&academy.y+academy.height<=dock.y+1,'Training Academy should fit above bottom navigation at 390×844');
 assert.deepEqual(errors,[]);
 console.log('Browser: real current menu adapter, four tabs, card-art fallback, setup, collection, service record, settings, daily challenge, original links, and responsive geometry passed.');
}finally{await browser.close();server.close()}

