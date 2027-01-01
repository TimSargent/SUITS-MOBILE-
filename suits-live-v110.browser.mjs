import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {humanCard} from './diamonds-collector-v1165.mjs';
import {raceCard} from './race-card-v1112.mjs';
import {crystal,M4,M8,M10,M12} from './new-races-v1109.mjs';
import {alienCard} from './battle-cards-v1150.mjs';
import {factionEmblem} from './faction-emblems-v1112.mjs';
import {mimicOverlay} from './mimic-feedback-v1124.mjs';
import {decorateFieldCard} from './field-effects-v1077.mjs';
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
  import {mountLiveMenu,paintLiveRecord,layoutBattle,hudHead} from './suits-live-v1180.mjs';
  import {humanCard} from './diamonds-collector-v1165.mjs';
  const $=id=>document.getElementById(id);
  const profile={wins:42,losses:27,draws:0,preferredFaction:'Diamonds',history:[],xp:1024};
  let deck=null,active=null,menu;
  for(const id of ['f','e']) $(id).innerHTML=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator'].map(f=>'<option value="'+f+'">'+f+'</option>').join('');
  $('profile-stats').innerHTML='<div id="v11-dossier-record"></div>';
  $('home-profile-copy').innerHTML='<div class="row v1180-player-line"><strong>QA Commander</strong><small>LVL 2</small></div><small class="v1180-player-rank">Recruit</small><div class="v1180-player-xp"><div class="xp-track"><i style="width:40%"></i></div><small>200 / 500 XP</small></div>';
  function close(){if(active){const id=active;active=null;$(id+'-drawer').dataset.open='false';$(id+'-drawer').inert=true;$(id).setAttribute('aria-expanded','false');menu?.closed(id)}}
  function open(id){if(active===id){close();return}close();active=id;if(id==='career'||id==='competitive')$(id+'-slot').append($('setup'));if(id==='profile-nav')$(id+'-slot').append($('profile-menu'));menu.showFor(id);$(id+'-drawer').dataset.open='true';$(id+'-drawer').inert=false;$(id).setAttribute('aria-expanded','true')}
  for(const id of ['career','competitive','home-profile','profile-nav','settings-nav','arsenal','medal-nav','cloud-nav','customization-nav','dev-room-nav','sign-out'])$(id).onclick=()=>open(id);
  document.body.dataset.screen='home';$('home').inert=false;
  menu=mountLiveMenu({open,close,canEnter:()=>true,getProfile:()=>profile,getActiveDeck:()=>deck,onCommand:item=>{window.commandId=item.id}});
  window.setDeck=(f,name)=>{deck={id:'starter:'+f,faction:f,name};menu.refreshDeck()};window.finishRestore=()=>{deck={id:'starter:Diamonds',name:'Diamonds',faction:'Diamonds'};menu.refreshDeck();$('home').dataset.accountView='ready'};
  paintLiveRecord(profile,{rating:1340,peak:1380,wins:12,losses:8});
  window.fixtureStatus=()=>{const p=$('active-players');p.textContent='7 online';p.removeAttribute('data-stale')};
  window.fixtureCombat=()=>{
    document.body.dataset.screen='combat';$('home').hidden=true;$('home-back').hidden=false;$('game').hidden=false;
    const enemy=[7,6,4,10].map(r=>humanCard(r,'Boffin')).join('');
    const owned={faction:'Verd',edition:1,serial:1,card_count:13,owner_user_id:'fixture'};
    const own=[4,6,10].map(r=>humanCard(r,'Verd','sacrifice','mark',owned)).join('');
    const hand=[3,10,11,12,14].map(r=>humanCard(r,'Boffin','deploy')).join('');
    const stat=(id,own)=>'<div class="panel stat" id="'+id+'">'+hudHead({side:own?'YOU':'OPPONENT',faction:own?'Afton Down':'Alien Collective',name:own?'QA Commander [Skill 1 · Unranked]':'STRATOS',base:own?12:18,adviceId:own?'fixture-advice':null})+'<div class="row"><span class="hp">'+(own?10:11)+' <small>/ 15 HP</small></span><span class="cp-value">7 <small>CP</small></span></div><div class="bar"><i style="width:60%"></i></div><div class="economy"><span>HAND 3</span><span>DECK 2</span><span>DISCARD 8</span></div><div class="abilities">Infiltration · awaiting deployment</div></div>';
    $('game').innerHTML='<div class="row"><small>CAREER · All abilities</small></div><div class="row"><b>ROUND 4 / 5</b><span>Your turn</span></div><div class="phase-tracker" style="height:24px">Command · Draw · Prepare · Combat</div><div class="row"><button data-advisor-toggle aria-pressed="true">STRATOS · ON</button></div><div class="shared-phase-clock"><span>COMBAT</span><strong>00:52</strong></div><div class="combat-ability-alert">Ability active • Review the alert</div><div class="table-layout">'+stat('fixture-enemy',false)+'<div class="panel arena"><h2>Enemy deployment</h2><div class="cards">'+enemy+'</div><div class="arena-divider">ENGAGEMENT</div><h2>Your deployment</h2><div class="cards">'+own+'</div></div>'+stat('fixture-player',true)+'<div class="panel hand"><h2>Your hand · 5 cards</h2><button class="swap-action">Tap here or your 2 to swap for enemy Drone</button><small class="swap-note">Enemy swapped a 2 for 9.</small><div class="cards">'+hand+'</div></div></div>';layoutBattle($('game'));$('fixture-advice').textContent='Play the highlighted 2 to swap for enemy Drone.';
  };
  window.suitsLaunchReady?.();window.fixtureReady=true;
  </script>`;
  html=html.replace(/<script type="module">[\s\S]*?<\/script>/,fixture);
  await route.fulfill({body:html,contentType:'text/html'})
 });
 await page.goto(base+'/accounts-v070.html');await page.waitForFunction(()=>window.fixtureReady);
 assert.ok(!(await page.locator('#home').isVisible()));assert.ok(!(await page.locator('.v1180-art-front').isVisible()));assert.match(await page.locator('.v1180-hero-loadout').textContent(),/Loadout unavailable/);await page.evaluate(()=>window.finishRestore());const nav=page.locator('.v11-nav');
 assert.deepEqual(await nav.locator('button').allTextContents(),['Play','Collection','Arsenal','Profile']);
 assert.equal(await nav.locator('[data-page=play]').getAttribute('aria-current'),'page');
 assert.equal(await page.locator('.v11-brand #game-version').innerText(),'v1.1.86');
 assert.equal(await page.locator('#multiplayer-nav #active-players').innerText(),'— online');
 await page.evaluate(()=>window.fixtureStatus());assert.equal(await page.locator('#multiplayer-nav #active-players').innerText(),'7 online');
 assert.equal(await page.locator('#active-players').count(),1);assert.equal(await page.locator('#game-version').count(),1);
 const logo=await page.locator('.v11-brand h1').boundingBox(),version=await page.locator('#game-version').boundingBox();assert.ok(logo&&version&&version.x>=logo.x+logo.width-1,'version next to logo');
 assert.equal(await page.locator('.v1180-profile-quick strong').innerText(),'QA Commander');
 assert.equal((await page.locator('.v1180-hero-loadout').textContent()).toUpperCase(),'DIAMONDS');
 await page.waitForFunction(()=>document.querySelector('.v1180-art-front').naturalWidth>0);
 assert.equal(await page.locator('.v1180-tables').count(),0);assert.equal(await page.locator('#competitive').isVisible(),false);assert.equal(await page.locator('#rules-nav').isVisible(),false);
 assert.ok(await page.locator('.v1180-daily').isVisible());await page.locator('.v1180-daily').click();assert.equal(await page.evaluate(()=>window.commandId),'daily');
 assert.equal(await page.locator('.v1180-briefings').getAttribute('open'),null);await page.locator('.v1180-briefings summary').click();assert.ok(await page.locator('.v116-banner').isVisible());await page.locator('.v1180-briefings summary').click();
 assert.ok(!(await page.locator('.version-tools').isVisible()));await page.evaluate(()=>window.scrollTo(0,0));
 await page.locator('#career').click();assert.equal(await page.locator('#home').getAttribute('data-setup'),'career');assert.ok(await page.locator('#setup').isVisible());assert.ok(!(await page.locator('.v1180-daily').isVisible()));
 assert.equal(await page.locator('.v1182-faction-brief').getAttribute('open'),null);
 const start=await page.locator('#new').boundingBox(),setupDock=await nav.boundingBox();assert.ok(start&&setupDock&&start.y+start.height<=setupDock.y+1,'Start Match fits above the bottom nav with default briefing collapsed');
 await page.locator('.v1182-faction-brief summary').click();assert.ok(await page.locator('.v11-brief-frame').isVisible());await page.locator('.v1182-faction-brief summary').click();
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
 await page.locator('#profile-nav').click();assert.match(await page.locator('#v11-dossier-record').innerText(),/42–27/);
 await page.locator('.v1225-medal-details summary').click();assert.equal(await nav.locator('[data-page=profile]').getAttribute('aria-current'),'page');assert.ok(await page.locator('#medal-gallery').isVisible());assert.equal(await page.locator('#medal-nav,#cloud-nav,#customization-nav').count(),0);
 await nav.locator('[data-page=arsenal]').click();assert.equal(await page.locator('#arsenal-drawer').getAttribute('data-open'),'true');
 await nav.locator('[data-page=play]').click();await page.evaluate(()=>window.setDeck('Diamonds','Diamonds'));
 for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width)}
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));const daily=await page.locator('.v1180-daily').boundingBox(),dock=await nav.boundingBox();assert.ok(daily&&dock&&daily.y+daily.height<=dock.y+1,'Daily challenge should fit above bottom navigation at 390×844');
 await page.evaluate(()=>window.fixtureCombat());
 for(const height of [844,740]){await page.setViewportSize({width:390,height});const geom=await page.evaluate(()=>{const r=sel=>document.querySelector(sel).getBoundingClientRect();const root=r('#game'),player=r('#fixture-player'),vitals=r('#fixture-player .v11-vitals'),hand=r('.table-layout>.hand');return {rootBottom:root.bottom,playerBottom:player.bottom,vitalsTop:vitals.top,vitalsBottom:vitals.bottom,handTop:hand.top,handBottom:hand.bottom,viewport:innerHeight}});assert.ok(geom.playerBottom<=geom.handTop+1,'player panel overlaps hand '+JSON.stringify(geom));assert.ok(geom.vitalsBottom<=geom.handTop&&geom.vitalsTop>=0,'HP/CP obscured '+JSON.stringify(geom));assert.ok(geom.handBottom<=Math.min(geom.viewport,geom.rootBottom)+2,'hand clipped '+JSON.stringify(geom))}
 // Test real generic human cards at constrained battlefield widths; verify both
 // corner indices and centered pip stay inside the card and never intersect.
 await page.evaluate(()=>document.fonts.ready);
 const verifyCards=async (selector,target=page)=>{
  const failures=await target.locator(selector).evaluateAll(cards=>cards.flatMap(card=>{
   const rect=card.getBoundingClientRect(), rects=[...card.querySelectorAll(':scope > .corner,:scope > .pip,:scope > .race-caption,:scope > .mimic-effect-tag,:scope > .field-effect-tag,:scope > .field-effect-number,:scope > .race-effective,:scope > .universal-card-note,:scope > .swarm-points,:scope > .swarm-lock,:scope > .collective-badge')].filter(e=>getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden').map(e=>({name:e.className,r:e.getBoundingClientRect()}));
   const issues=[];
   for(const {name,r} of rects)if(r.x<rect.x-.5||r.y<rect.y-.5||r.right>rect.right+.5||r.bottom>rect.bottom+.5)issues.push(name+' out of bounds');
   for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i].r,b=rects[j].r;if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5)issues.push(rects[i].name+' overlaps '+rects[j].name)}
   return issues.map(issue=>card.getAttribute('aria-label')+' ('+rect.width.toFixed(1)+'×'+rect.height.toFixed(1)+'): '+issue);
  }));
  assert.deepEqual(failures,[],'Card typography geometry');
 };
 for(const [width,height] of [[320,660],[360,740],[390,844],[412,800],[768,1024]]){
  await page.setViewportSize({width,height});
  await verifyCards('.arena-side:first-child .card');
  await verifyCards('.hand .card');
 }
 // Production collector art should be noticeably larger at normal mobile sizes.
 const showcaseMarkup=[11,12,13].map(r=>humanCard(r,'Diamonds')).join('');
 for(const [width,height] of [[390,844],[412,800],[390,740]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>window.fixtureCombat());
  await page.evaluate(markup=>{
   document.querySelector('.v1172-alert-stack')?.remove();
   document.querySelector('.swap-action')?.remove();document.querySelector('.swap-note')?.remove();
   for(const row of document.querySelectorAll('.arena-side>.cards')){row.innerHTML=markup;row.style.setProperty('--v11-count',3)}
  },showcaseMarkup);
  assert.equal(await page.locator('.shared-phase-clock [data-advisor-toggle]').count(),1,'Advisor toggle colocated with timer');
  assert.equal(await page.locator('.shared-phase-clock>strong').innerText(),'00:52');
  const measure=()=>page.evaluate(()=>{const card=document.querySelector('.arena-side>.cards>.card'),arena=document.querySelector('.arena'),last=Array.from(document.querySelectorAll('.arena-side>.cards>.card')).at(-1),hand=document.querySelector('.hand'),hp=document.querySelector('#fixture-player .v11-vitals');const r=e=>e.getBoundingClientRect();return {width:r(card).width,height:r(card).height,arenaBottom:r(arena).bottom,lastBottom:r(last).bottom,handTop:r(hand).top,hpBottom:r(hp).bottom,handBottom:r(hand).bottom,viewport:innerHeight}});
  await page.locator('link[href*="suits-battle-showcase-v1185.css"]').evaluate(e=>e.disabled=true);
  await page.waitForFunction(()=>!getComputedStyle(document.querySelector('.table-layout')).getPropertyValue('--showcase-card-cap').trim());
  const baseline=await measure();
  await page.locator('link[href*="suits-battle-showcase-v1185.css"]').evaluate(e=>e.disabled=false);
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.table-layout')).getPropertyValue('--showcase-card-cap').trim()==='108px');
  const improved=await measure();
  console.log('Showcase '+width+'×'+height+': '+JSON.stringify({baseline,improved}));
  assert.ok(improved.width>=baseline.width+10,'Battlefield cards should gain at least 10px at '+width+'×'+height);
  assert.ok(improved.width>=65,'Battlefield art should remain distinguishable at '+width+'×'+height);
  assert.ok(improved.lastBottom<=improved.arenaBottom+1,'Own cards clipped in normal combat');
  assert.ok(improved.hpBottom<=improved.handTop&&improved.handBottom<=improved.viewport+1,'HP or hand clips in showcase layout');
 }
 // Restore the compact mixed-faction fixture for all-rank geometry checks.
 await page.evaluate(()=>window.fixtureCombat());
 // Exercise the same renderer at explicit sizes spanning multi-player field
 // miniatures and full-width combat cards; rank 10 must not be an exception.
 const standardRanks=[2,3,4,5,6,7,8,9,10,11,12,13,14].map(r=>humanCard(r,'Boffin')).join('');
 await page.evaluate(markup=>{const row=document.querySelector('.arena-side:first-child .cards');row.innerHTML=markup;row.style.flexWrap='wrap';},standardRanks);
 for(const width of [28,36,48,64,82]){
  await page.locator('.arena-side:first-child .card').evaluateAll((cards,width)=>cards.forEach(c=>c.style.setProperty('width',width+'px','important')),width);
  await verifyCards('.arena-side:first-child .card');
 }
 // Reproduce Josh's Crystalline 9, 9, 10 deployment, with the real
 // Boomerang alert. Both deployment rows must remain visible at this viewport.
 await page.setViewportSize({width:412,height:800});
 await page.evaluate(()=>window.fixtureCombat());
 const crystalline=[crystal(7,1),crystal(7,1),crystal(10)].map(r=>raceCard(r)).join('');
 await page.evaluate(markup=>{
   const enemy=document.querySelector('.arena-side:first-child .cards');enemy.innerHTML=markup;
   enemy.style.setProperty('--v11-count',3);
   document.querySelector('.arena-divider').classList.add('v11-intel-rail');
   document.querySelector('.combat-ability-alert').innerHTML='<strong>ENEMY BOOMERANG ACTIVATED</strong><span>Your 7 returned to your hand. It cannot be played again this engagement.</span>';
   document.querySelector('.swap-action').remove();document.querySelector('.swap-note').remove();
 },crystalline);
 await verifyCards('.arena-side:first-child .card');
 const arenaGeometry=await page.evaluate(()=>{const arena=document.querySelector('.arena.v11-zoned'),a=arena.getBoundingClientRect(),last=arena.querySelector('.arena-side:last-child .card').getBoundingClientRect();return {bottom:a.bottom,cardBottom:last.bottom}});
 assert.ok(arenaGeometry.cardBottom<=arenaGeometry.bottom+1,'Own deployment clipped in Boomerang fixture '+JSON.stringify(arenaGeometry));
 // Render the complete family of production text faces, including all crystal
 // growth stages and their captions, and actual decorated Mimic effects.
 const standardAll=['Boffin','Verd','Diamonds','Afton Down'].flatMap(f=>[2,10,14].map(r=>humanCard(r,f)));
 const crystals=[7,8,10,12].flatMap(base=>[0,1,2,3].map(stage=>raceCard(crystal(base,stage))));
 const mimics=[M4,M8,M10,M12].map(r=>raceCard(r));
 const state={phase:'play',players:[{faction:'Mimics',played:[M4],fieldValues:[12]},{faction:'Boffin',played:[10]}],mimicEvents:[{type:'copy',side:0,slot:0,value:12}],fieldEffects:[[['+4']],[]]};
 const decorated=decorateFieldCard(mimicOverlay(raceCard(M4),state,0,0),state,0,0);
 const singleCorner=(label,face,emblem,caption='')=>'<button class="card '+face+'" aria-label="'+label+'"><span class="corner">'+label+'</span><span class="pip"><strong>'+label+'</strong><i>'+emblem+'</i>'+caption+'</span></button>';
 const variants=[...standardAll, humanCard(10,'Verd','','',{faction:'Verd',edition:1,serial:1,card_count:13,owner_user_id:'fixture'}), ...crystals,...mimics,
  decorated, singleCorner(16,'gladiator-card',factionEmblem('Predator')),
  singleCorner(12,'predator-card',factionEmblem('Predator')),
  singleCorner(14,'','✦','<small style="font:8px system-ui">FUSED</small>'),
  ...[alienCard(106,'','swarm-boost'),alienCard(108,'','swarm-blocked'),alienCard(103)]];
 // Use the real CSS of each production screen, not a parallel style mockup.
 for(const filename of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html']){
  console.log('Verifying all-faction face geometry in '+filename);
  const q=await browser.newPage({viewport:{width:412,height:800}});
  try{
   const doc=readFileSync(filename,'utf8');
   const styles=[...doc.matchAll(/<style[^>]*>[\s\S]*?<\/style>|<link\b[^>]*rel="stylesheet"[^>]*>/g)].map(m=>m[0]).join('');
   const cards=variants.join('');
   const body=filename==='tables-lab.html'?'<div class="table-battle" data-unified="true"><div class="table-layout duel-layout"><div class="arena"><div class="cards" id="family">'+cards+'</div></div></div></div>':'<div class="table-layout"><div class="arena"><div class="cards" id="family">'+cards+'</div></div></div>';
   await q.route(base+'/__card-test.html',route=>route.fulfill({contentType:'text/html',body:'<html class="suits-stencil"><head>'+styles+'</head><body class="suits-v11">'+body+'</body></html>'}));
   await q.goto(base+'/__card-test.html');
   await q.evaluate(()=>document.fonts.ready);
   for(const width of [28,36,48,64,82,108]){
    await q.locator('#family>.card').evaluateAll((cards,width)=>cards.forEach(c=>{c.style.setProperty('width',width+'px','important');c.style.setProperty('height',width*25/18+'px','important');c.style.setProperty('flex','0 0 auto','important')}),width);
    await verifyCards('#family>.card:not(:has(>.collector-face))',q);
    const artGeometry=await q.locator('#family>.card:has(>.collector-face)').evaluateAll(cards=>cards.every(c=>{const a=c.getBoundingClientRect(),b=c.querySelector('.collector-face').getBoundingClientRect();return b.left>=a.left-.5&&b.top>=a.top-.5&&b.right<=a.right+.5&&b.bottom<=a.bottom+.5}));assert.ok(artGeometry,'Collector artwork remains contained');
   }
  }finally{await q.close()}
 }
 assert.deepEqual(errors,[]);
 console.log('Browser: real current menu adapter, four tabs, card-art fallback, setup, collection, service record, settings, daily challenge, original links, and responsive geometry passed.');
}finally{await browser.close();server.close()}

