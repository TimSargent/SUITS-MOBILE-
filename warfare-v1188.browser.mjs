import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

// Run against actual production markup and renderer; replace only the network
// boundary with deterministic, non-player fixture data. Never connect to live SUITS.
const engine=process.env.VISUAL_ENGINE||'chromium';
const captureDir=resolve(process.env.VISUAL_OUTPUT||'visual-results',engine);
mkdirSync(captureDir,{recursive:true});
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=createServer((req,res)=>{
 const path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404).end();return}
 res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path))
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
const results=[],failures=[];
const own={faction:'Afton Down',life:11,cp:10,played:[7,13],hand:[2,6,-1032392],legalRanks:[2,6],handCount:3,discard:[3,4,5],deploymentLimit:3};
const enemy={faction:'Verd',life:7,cp:5,played:[4,9,13],handCount:2,deploymentLimit:3};
let version=0;
function fixture(stage='combat',extra={},mExtra={}){
 return {id:'visual-fixture',me:0,p1:'visual-own',p2:'visual-enemy',version:(version+=2),ranked:false,status:'active',opponent:'Opponent • test',state:{engineVersion:'shared',round:3,phase:'play',turn:0,actionRequired:true,clock:{stage,deadline:new Date(Date.now()+60000).toISOString()},players:[own,enemy],cfg:{phasedRounds:true},...extra},...mExtra};
}
function cosmetics(m){
 // Fake verified opponent slot, not a real account or inventory record.
 return m.state.players[1].faction==='Verd'&&m.state.players[1].played.includes(13)?[{seat:m.p2,slot:m.state.players[1].played.indexOf(13),rank:13,appearance:{faction:'Verd',edition:1,serial:1,card_count:13,card_position:13,owner_user_id:m.p2,foil_positions:[13],art_variant:'joshua-relic',card_id:'VERD-01-00001-13'}}]:[];
}
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',deviceScaleFactor:1});
 await page.addInitScript(()=>localStorage.setItem('suits.card.print','large'));
 const errors=[];page.on('pageerror',e=>errors.push(e.stack||e.message));
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(!url.startsWith(base))return route.abort(); // deny every live request
  if(new URL(url).pathname!='/multiplayer-v100.html')return route.continue();
  let h=readFileSync('multiplayer-v100.html','utf8');
  // Preserve the original drawMatch, card(), layoutBattle(), aspect rules,
  // appearance resolver, and STRATOS. Stub authenticated API responses only.
  const apiAnchor="const realApi=accounts(localStorage,()=>{});";
  assert.ok(h.includes(apiAnchor),'Production API anchor changed');
  h=h.replace(apiAnchor,apiAnchor+`
   Object.assign(realApi,{
    auth:async()=>({user:{id:'visual-own'}}),user:async()=>({id:'visual-own'}),
    loadDecks:async()=>({decks:[]}),collectibleDecks:async()=>({uid:'visual-own',decks:[]}),
    matchCollectibles:async()=>[],revealedMatchCollectibles:async()=>window.__visualAppearance,
    multiplayer:async payload=>{
     window.__submittedActions??=[];window.__submittedActions.push(payload);
     // A target accepted by the authoritative server returns a new match view.
     if(payload.action==='recall-deploy')throw Error('Card deployment is final');
     if(payload.action==='universal-choice'){
      const m=window.__visualMatch;
      const updated={...m,version:m.version+1,state:{...m.state,universalReaction:null,clock:{...m.state.clock,stage:'combat'}}};
      window.__visualMatch=updated;
      window.__visualAppearance={...window.__visualAppearance,version:updated.version};
      return {match:updated};
     }
     if(payload.action==='resolve-proceed'){
      const m=window.__visualMatch,proceeded=[...(m.state.clock.proceeded||[false,false])];proceeded[m.me]=true;
      const updated={...m,version:m.version+1,state:{...m.state,actionRequired:false,clock:{...m.state.clock,proceeded}}};
      window.__visualMatch=updated;return {match:updated};
     }
     if(payload.action==='get')return {match:window.__visualMatch};
     return {};
    },recordCollectibleEvents:async()=>true,collectibleCardLegacy:async()=>{window.__legacyReads=(window.__legacyReads||0)+1;throw Error('Private legacy must not be queried for public slots')},rankLabels:async()=>[],onlineReward:async()=>0,
    comms:async()=>({messages:[],blocked:[],blocks:[],uid:'visual-own'})
   });`);
  // Stop all background polling and hide no production HUD elements.
  const anchor='if(!privateTest)void diamondCollection.load();queuePoll(0);setInterval(tickClock,200);setInterval(()=>{if(!document.hidden&&!needsSync&&!busy)checkIn()},5000);';
  assert.ok(h.includes(anchor),'Production match startup anchor changed');
  h=h.replace(anchor,`leavingPage=true;window.drawFixture=(m,slots)=>{
    window.__visualMatch=m;window.__visualAppearance={version:m.version,round:m.state.round,slots};
    match=m;current=m.id;seenVersion=m.version;needsSync=false;failures=0;
    document.getElementById('lobby').hidden=true;document.getElementById('battle').hidden=false;
    connection('ready','Battlefield synchronized · live');notice('Connected');
    drawMatch(m,false);
   };window.visualAdvisorReady=()=>advisor.ready;
   window.visualAcknowledge=async()=>{leavingPage=false;try{await refresh(true)}finally{leavingPage=true}};`);
  // A late pageshow event in WebKit must not restart the real poller.
  const lifeCycle="window.addEventListener('pageshow',()=>{leavingPage=false;recover();});";
  assert.ok(h.includes(lifeCycle),'Production page lifecycle anchor changed');
  h=h.replace(lifeCycle,"window.addEventListener('pageshow',()=>{if(!window.drawFixture){leavingPage=false;recover();}});");
  h=h.replace('<script type="module" src="./site-visit-v1163.mjs"></script>','');
  return route.fulfill({contentType:'text/html',body:h});
 });
 await page.goto(base+'/multiplayer-v100.html');
 await page.waitForFunction(()=>typeof window.drawFixture==='function'&&window.visualAdvisorReady());
 const rectMetrics=()=>page.evaluate(()=>{
  const rect=e=>e.getBoundingClientRect(),arena=document.querySelector('#board .arena'),ar=rect(arena),sides=[...arena.querySelectorAll('.arena-side')],hand=document.querySelector('.panel.hand');
  const cards=[...arena.querySelectorAll('.cards>.card')];
  return {arenaHeight:ar.height,arenaScroll:arena.scrollHeight-arena.clientHeight,cardWidths:cards.map(c=>rect(c).width),cardAspect:cards.map(c=>rect(c).width/rect(c).height),
   rows:sides.map(s=>{const r=rect(s);return [...s.querySelectorAll('.cards>.card')].every(c=>{const x=rect(c);return x.top>=r.top-1&&x.bottom<=r.bottom+1&&x.left>=r.left-1&&x.right<=r.right+1})}),
   rowCardsOverlap:sides.some(s=>{const cs=[...s.querySelectorAll('.cards>.card')].map(rect);return cs.some((c,i)=>i>0&&c.left<cs[i-1].right-1)}),
   overlap:rect(sides[0]).bottom>rect(sides[1]).top,divider:rect(arena.querySelector('.arena-divider')).top,
   hand:hand?rect(hand).bottom:null,viewport:innerHeight,bodyOverflow:document.documentElement.scrollWidth>innerWidth+1,
   imageFailures:cards.flatMap(c=>[...c.querySelectorAll('img')]).filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src),
   handActions:[...document.querySelectorAll('.panel.hand button[data-action]')].map(x=>x.dataset.action)};
 });
 async function render(m){
  await page.evaluate(([m,slots])=>window.drawFixture(m,slots),[m,cosmetics(m)]);
  // Wait for the async public appearance to cause the same production repaint.
  if(cosmetics(m).length&&m.state.phase!=='shop'&&m.state.phase!=='prepare'&&m.state.clock.stage!=='resolve')await page.locator('#pvp-field-1 .collector-foil').first().waitFor({state:'attached',timeout:5000});
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#board .card img')].map(i=>i.decode().catch(()=>{})))});
 }
 async function capture(name,check){
  let details;
  try{details=await check();
   await page.screenshot({path:resolve(captureDir,name+'.png'),fullPage:true,animations:'disabled'});
   assert.equal(await page.locator('#connection-strip').getAttribute('data-state'),'ready');
   assert.equal(await page.locator('#notice').innerText(),'Connected');
   assert.equal(await page.locator('#board').getAttribute('data-syncing'),null);
   results.push({name,passed:true,details})
  }catch(e){failures.push(name+': '+e.message);results.push({name,passed:false,error:e.message,details});
   await page.screenshot({path:resolve(captureDir,name+'-failure.png'),fullPage:true,animations:'disabled'}).catch(()=>{})
  }
 }
 const testGeometry=async (height,{normal=true,replacement=false}={})=>{
  const metrics=await rectMetrics();
  console.log(JSON.stringify(metrics));
  assert.ok(metrics.rows.every(Boolean),JSON.stringify(metrics));assert.ok(!metrics.overlap&&!metrics.rowCardsOverlap);
  assert.ok(metrics.cardAspect.every(v=>Math.abs(v-.72)<.045),JSON.stringify(metrics));
  assert.ok(Math.min(...metrics.cardWidths)>=45,JSON.stringify(metrics));
  assert.equal(metrics.bodyOverflow,false);assert.deepEqual(metrics.imageFailures,[]);
  assert.deepEqual(metrics.handActions,['play:2','play:6']);
  // Advice is intentionally collapsed during combat: Chromium reports an empty
  // innerText for its non-rendered descendants. Open the real disclosure to
  // verify the recommendation is actually readable, then restore it.
  const disclosure=page.locator('#board .v11-advice');
  const summary=disclosure.locator('summary');
  assert.equal(await disclosure.getAttribute('open'),null);
  await summary.click();
  const tip=page.locator('#v11-pvp-advice');
  await tip.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#v11-pvp-advice')?.textContent.includes('Play 6'));
  assert.doesNotMatch(await tip.innerText(),/Play Q/);
  assert.match(await tip.innerText(),/Play 6/);
  await summary.click();
  // A short viewport may scroll; the rows themselves must not overlap and
  // the primary hand action must be reachable, even when the alert needs room.
  if(normal){assert.ok(metrics.arenaScroll<=2,JSON.stringify(metrics));assert.ok(metrics.hand<=height,JSON.stringify(metrics))}
  else await page.locator('.panel.hand [data-action="play:6"]').scrollIntoViewIfNeeded();
  return metrics;
 };
 for(const [width,height] of [[390,844],[360,780],[430,932],[768,1024],[1600,900],[1280,800],[320,568]]){
  await page.setViewportSize({width,height});
  await page.evaluate(enabled=>{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>enabled?[{connected:true,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}]:[]});window.dispatchEvent(new Event('resize'))},width===1280);
  await capture('combat-'+width+'x'+height,async()=>{await render(fixture());return testGeometry(height,{normal:height>=780})});
  if(height===568)await capture('combat-320x568-top',async()=>{
   await page.evaluate(()=>{window.scrollTo(0,0);const battle=document.querySelector('#battle');battle.scrollTop=0;const board=document.querySelector('#board');board.scrollTop=0;for(const el of board.querySelectorAll('*'))if(el.scrollTop)el.scrollTop=0});
   assert.ok(await page.locator('#pvp-phase-clock').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}));
   return rectMetrics();
  });
 }
 // Exercise actual in-hand cards for every faction at normal and cramped
 // mobile widths, not just their full-size Collection/Inspector representations.
 const handFixtures=[
  ['Diamonds',[14,10,6,3,8],[2,9]],
  ['Verd',[14,10,6,3,8],[2,9]],
  ['Afton Down',[14,10,6,3,8],[2,9]],
  ['Boffin',[14,10,6,3,8],[2,9]],
  ['Alien Collective',[106,108,103,106,108],[106,108]],
  ['Crystalline',[470,472,483,521,520],[471,481]],
 ];
 // The accessibility preference is intentionally large for the earlier geometry
 // tests. Check the canonical standard and the approved large print independently.
 async function selectPrint(mode){
  await page.evaluate(mode=>{
   const key='suits.card.print',oldValue=localStorage.getItem(key);
   localStorage.setItem(key,mode);
   window.dispatchEvent(new StorageEvent('storage',{key,oldValue,newValue:mode,storageArea:localStorage}));
  },mode);
  assert.equal(await page.locator('html').getAttribute('data-card-print'),mode);
 }
 for(const [width,height] of [[390,844],[320,568]]){
  await page.setViewportSize({width,height});
  for(const [faction,hand,played] of handFixtures)await capture('uniform-hand-'+faction.toLowerCase().replaceAll(' ','-')+'-'+width,async()=>{
   const p={...own,faction,hand,played,legalRanks:[...new Set(hand)],handCount:hand.length,discard:[]};
   await render(fixture('combat',{players:[p,enemy]}));
   const readMetrics=()=>page.locator('#board .panel.hand .card').evaluateAll(cards=>cards.map(card=>{
    const frame=card.querySelector('.suits-print-frame'),top=frame?.querySelector('.suits-print-top'),bottom=frame?.querySelector('.suits-print-bottom');
    const a=top?.querySelector('.suits-print-value'),b=bottom?.querySelector('.suits-print-value'),symbol=top?.querySelector('.suits-print-symbol');
    if(!frame||!a||!b||!symbol)return {missing:true,card:card.getAttribute('aria-label')};
    const f=frame.getBoundingClientRect(),t=top.getBoundingClientRect(),u=bottom.getBoundingClientRect(),x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
    const inside=r=>r.left>=f.left-1&&r.right<=f.right+1&&r.top>=f.top-1&&r.bottom<=f.bottom+1;
    return {width:f.width,height:f.height,art:card.querySelector('img')?.getAttribute('src'),markup:card.innerHTML,rank:parseFloat(getComputedStyle(a).fontSize),bottomRank:parseFloat(getComputedStyle(b).fontSize),lineHeight:parseFloat(getComputedStyle(a).lineHeight),
     symbol:symbol.getBoundingClientRect().width,topX:(t.left-f.left)/f.width,bottomX:(f.right-u.right)/f.width,topY:(t.top-f.top)/f.height,bottomY:(f.bottom-u.bottom)/f.height,
     mirror:top.innerHTML===bottom.innerHTML,rotation:getComputedStyle(bottom).transform,inside:inside(x)&&inside(y),font:getComputedStyle(a).fontFamily};
   }));
   await selectPrint('standard');
   const standard=await readMetrics();
   assert.equal(standard.length,hand.length);
   assert.ok(await page.evaluate(()=>[...document.fonts].some(f=>f.family.replaceAll('"','')==='Suits Stencil'&&f.status==='loaded')),'The canonical stencil font must actually load');
   function check(metrics,large){
    for(const m of metrics){
     const rank=large?Math.min(Math.max(.2275*m.width,19.25),.46*m.width):Math.max(.13*m.width,11);
     const symbol=large?Math.min(Math.max(.175*m.width,12.25),.38*m.width):Math.max(.10*m.width,7);
     assert.ok(!m.missing&&m.inside&&m.mirror,JSON.stringify(m));
     assert.ok(m.font.includes('Suits Stencil')&&Math.abs(m.rank-rank)<.2,JSON.stringify(m));
     assert.ok(Math.abs(m.rank-m.bottomRank)<.1&&Math.abs(m.rank-m.lineHeight)<.2&&Math.abs(m.symbol-symbol)<.2,JSON.stringify(m));
     // CSS layout/180-degree transforms are quantized differently by WebKit
     // and Chromium. Permit at most 0.75 CSS px of rounding on tiny cards
     // without relaxing the canonical inset check at normal card sizes.
     const inset=(actual,expected,dimension)=>Math.abs(actual-expected)<=Math.max(.008,.75/dimension);
     assert.ok(inset(m.topX,.03,m.width)&&inset(m.bottomX,.03,m.width)&&inset(m.topY,.035,m.height)&&inset(m.bottomY,.035,m.height),JSON.stringify(m));
     assert.match(m.rotation,/matrix\(-1, 0, 0, -1,/);
    }
   }
   check(standard,false);
   const label=faction.toLowerCase().replaceAll(' ','-')+'-'+width;
   await page.screenshot({path:resolve(captureDir,'hand-standard-'+label+'.png'),fullPage:true,animations:'disabled'});
   await selectPrint('large');
   const large=await readMetrics();
   assert.equal(large.length,standard.length);
   check(large,true);
   for(let i=0;i<large.length;i++){
    const a=standard[i],b=large[i];
    assert.ok(b.rank>a.rank&&b.symbol>a.symbol,'Large print must actually enlarge the rank and symbol');
    for(const key of ['width','height','art','markup'])assert.equal(b[key],a[key],'Large print altered '+key);
   }
   await page.screenshot({path:resolve(captureDir,'hand-large-'+label+'.png'),fullPage:true,animations:'disabled'});
   await selectPrint('standard');
   assert.deepEqual(await readMetrics(),standard,'Returning to Standard must restore the original card exactly');
   await selectPrint('large'); // preserve the accessibility setting for remaining coverage
   return {standard:standard.map(({markup,...m})=>m),large:large.map(({markup,...m})=>m)};
  });
 }
 await page.setViewportSize({width:390,height:844});
 await capture('crystalline-evolution',async()=>{
  // The same printed base evolves into a different approved creature as its
  // growth increases. Check the actual hand, battlefield and inspector.
  const p={...own,faction:'Crystalline',played:[471,481],hand:[470,472,483,521,520],legalRanks:[470,472,483,521,520],handCount:5};
  const o={...enemy,faction:'Crystalline',played:[482,501],handCount:2};
  await render(fixture('combat',{players:[p,o]}));
  const observed=await page.locator('#board .crystalline-illustrated').evaluateAll(cards=>cards.map(c=>({value:Number(c.querySelector('.suits-print-top .suits-print-value').textContent),bottom:Number(c.querySelector('.suits-print-bottom .suits-print-value').textContent),art:c.querySelector('img').getAttribute('src'),ok:c.querySelector('img').complete&&!!c.querySelector('img').naturalWidth})));
  assert.equal(observed.length,9,JSON.stringify(observed));
  const tiers={7:7,9:8,10:10,11:10,12:12,14:12};
  for(const card of observed){assert.ok(card.ok);assert.equal(card.value,card.bottom);assert.ok(card.art.endsWith('/'+tiers[card.value]+'.webp'),JSON.stringify(card))}
  const evolved=page.locator('#pvp-field-0 .crystalline-illustrated').nth(1);
  assert.equal(await evolved.locator('.suits-print-top .suits-print-value').innerText(),'10');
  await evolved.click();await page.locator('.card-inspect-bubble').click();
  await page.locator('dialog.card-inspector[open]').waitFor({state:'visible'});
  await page.getByRole('button',{name:'Preview foil'}).click();
  assert.match(await page.locator('.card-inspector .crystal-face img').getAttribute('src'),/\/10-foil\.webp$/);
  await page.getByRole('button',{name:'Show standard'}).click();
  assert.match(await page.locator('.card-inspector .crystal-face img').getAttribute('src'),/\/10\.webp$/);
  await page.locator('.card-inspect-close').click();await page.locator('dialog.card-inspector').waitFor({state:'hidden'});
 });
 for(const [width,height] of [[390,844],[768,1024],[1024,768]]){
  await page.setViewportSize({width,height});
  await capture('deployment-final-'+width+'x'+height,async()=>{
   // Old cached snapshots must not resurrect a recall affordance.
   const m=fixture('combat',{turn:1,actionRequired:false,recallDeployment:{index:1,slot:1,rank:13},players:[{...own,hand:[2,6,9],legalRanks:[],handCount:3},enemy]},{ranked:width!==390});
   await render(m);const row=page.locator('.panel.hand .cards').last(),b=row.locator('.recall-deployment-card,[data-action="recall-deploy"]');
   assert.equal(await b.count(),0);assert.equal(await row.locator('.card').count(),3);assert.equal(await row.locator('button[data-action^="play:"]:enabled').count(),0);
   const next=fixture('combat',{turn:0,actionRequired:true,players:[{...own,hand:[2,6,9],legalRanks:[2,6,9],handCount:3},enemy]},{ranked:m.ranked});
   await render(next);assert.equal(await b.count(),0);assert.equal(await row.locator('button[data-action="play:6"]:enabled').count(),1);
   assert.equal(await row.locator('.card').count(),3);assert.equal(await page.evaluate(()=>window.__submittedActions?.some(x=>x.action==='recall-deploy')??false),false);
   return {committed:true,opponentResponded:true,ranked:m.ranked};
  });
 }
 await page.setViewportSize({width:390,height:844});
 await capture('boomerang-replacement',async()=>{
  await render(fixture('combat',{universalEvents:[{kind:'boomerang',actor:1,target:0,rank:-1032392}],cpStatuses:[{id:'boomerang',state:'resolved',side:1,title:'ENEMY BOOMERANG ACTIVATED',detail:'CARD RETURNED'}]}));
  assert.equal(await page.locator('.combat-ability-next').count(),0);assert.match(await page.locator('.hand h2').innerText(),/DEPLOY A DIFFERENT CARD/);
  assert.match(await page.locator('#board').innerText(),/BOOMERANG/i);return testGeometry(844,{normal:true,replacement:true});
 });
 await capture('ability-target',async()=>{
  await render(fixture('universal',{actionRequired:false,turn:1}));
  assert.match(await page.locator('#pvp-phase-clock').innerText(),/ABILITY TARGET/);
  assert.equal(await page.locator('#v11-pvp-advice').count(),0);
 });
 await capture('ordinary-values-clean',async()=>{
  await render(fixture('combat',{players:[{...own,fieldValues:[7,10]},{...enemy,fieldValues:[4,9,10]}]}));
  assert.equal(await page.locator('#board .mimic-effect-tag').count(),0);
  assert.equal(await page.locator('#pvp-field-1 [data-collector-id="VERD-01-00001-13"]').count(),1);
  // Revealed legacy/unowned opponent cards still use the approved base artwork.
  const standard=page.locator('#pvp-field-1 .collector-verd-genesis');
  assert.equal(await standard.count(),2);
  assert.deepEqual(await standard.locator('img').evaluateAll(imgs=>imgs.map(img=>new URL(img.src).pathname.split('/').at(-1))),['4.webp','9.webp']);
  assert.equal(await standard.locator('.collector-serial').count(),0);
  assert.equal(await page.locator('#pvp-field-1 .collector-verd-foil-13-relic').count(),1);
 });
 await capture('opponent-collector-inspector',async()=>{
  await page.locator('#pvp-field-1 [data-collector-id="VERD-01-00001-13"]').click();
  await page.locator('.card-inspect-bubble').click();
  await page.locator('dialog.card-inspector[open]').waitFor({state:'visible'});
  await page.locator('.card-inspect-stage').click();
  const back=await page.locator('.card-inspect-back').innerText();
  assert.match(back,/VERD-01-00001-13/);assert.match(back,/Holographic foil/);
  assert.match(back,/Private card legacy is available to its owner/);
  assert.doesNotMatch(back,/Registered owner|Not available/);
  assert.equal(await page.evaluate(()=>window.__legacyReads||0),0);
 });
 await page.locator('.card-inspect-close').click();
 await page.locator('dialog.card-inspector').waitFor({state:'hidden'});
 for(const [width,height] of [[390,844],[320,568]]){
  await page.setViewportSize({width,height});
  await capture('boomerang-target-'+width+'x'+height,async()=>{
   await render(fixture('universal',{round:height===568?4:3,universalReaction:{side:0,kind:'boomerang',enemySlots:[{slot:1,rank:9},{slot:2,rank:13}]}}));
   const confirm=page.locator('[data-action="universal-choice"]');
   assert.equal(await page.locator('#board [data-inspect-key]').count(),0);
   assert.equal(await page.locator('#pvp-field-1 .warfare-card-target').count(),2);
   assert.equal(await page.locator('#pvp-field-0 .warfare-card-target').count(),0);
   const widths=await page.locator('.warfare-card-target').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().width));assert.ok(widths.every(w=>w>=70),JSON.stringify(widths));
   assert.equal(await confirm.isEnabled(),false);
   assert.ok(await confirm.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}));
   await page.locator('#pvp-field-1 [data-action="universal-enemy:1"]').click();
   assert.equal(await page.locator('#pvp-field-1 [data-action="universal-enemy:1"]').getAttribute('aria-pressed'),'true');
   assert.equal(await confirm.isEnabled(),true);assert.ok(await confirm.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}));
   assert.ok(await page.locator('#pvp-field-1 [data-action="universal-enemy:1"]').evaluate(e=>{const a=e.getBoundingClientRect(),b=e.closest('.table-layout').getBoundingClientRect();return a.top>=b.top-1&&a.bottom<=b.bottom+1&&a.bottom<=innerHeight}), 'Selected card must remain visible above the confirmation dock');
   assert.equal(await page.locator('.card-inspect-bubble').isVisible(),false);
  });
 }
 await page.setViewportSize({width:390,height:844});
 await capture('annex-target-two-sides',async()=>{
  await render(fixture('universal',{universalReaction:{side:0,kind:'annex',slots:[{slot:0,rank:7}],enemySlots:[{slot:2,rank:13}]}}));
  const confirm=page.locator('[data-action="universal-choice"]');
  await page.locator('[data-action="universal-own:0"]').click();
  assert.equal(await confirm.isEnabled(),false);
  await page.locator('[data-action="universal-enemy:2"]').click();assert.equal(await confirm.isEnabled(),true);
  assert.equal(await page.locator('.target-selected').count(),2);
 });
 await capture('annex-target-confirmed',async()=>{
  const confirm=page.locator('[data-action="universal-choice"]');
  await confirm.click();await page.waitForFunction(()=>window.__submittedActions?.some(a=>a.action==='universal-choice'));
  const payload=await page.evaluate(()=>window.__submittedActions.find(a=>a.action==='universal-choice'));assert.equal(payload.slot,0);assert.equal(payload.other,2);
  await confirm.waitFor({state:'detached'});
  await page.evaluate(()=>window.visualAcknowledge());
  assert.equal(await page.locator('#board .target-selected').count(),0);
  assert.equal(await page.locator('#notice').innerText(),'Connected');
 });
 await capture('sabotage-target',async()=>{
  await render(fixture('sabotage',{sacrifice:{slots:[1]}}));
  assert.equal(await page.locator('#pvp-field-0 [data-action="sabotage-discard:1"]').count(),1);
  assert.equal(await page.locator('#board [data-inspect-key]').count(),0);
  assert.match(await page.locator('.warfare-target-controls').innerText(),/Tap a highlighted card/);
 });
 await capture('rapid-growth-six-card-prepare',async()=>{
  const p={...own,ability:'growth',remaining:0,hand:[2,3,4,5,6,7],handCount:6,played:[]};
  await render(fixture('prepare',{phase:'prepare',players:[p,enemy]}));
  const rect=await page.locator('#board .prepare>.cards.hand>.card').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,bottom:r.bottom,width:r.width,height:r.height}}));
  assert.equal(rect.length,6);assert.ok(rect.every(r=>Math.abs(r.top-rect[0].top)<2&&Math.abs(r.width/r.height-.72)<.04));
  assert.ok(rect.every((r,i)=>i===0||r.left>=rect[i-1].right-1));assert.ok(rect.at(-1).right<=390);
 });
 await capture('recall-preparation-separated-actions',async()=>{
  const p={...own,ability:'recall',remaining:1,hand:[2,3,4,5,6],handCount:5,discard:[7,8],played:[]};
  await render(fixture('prepare',{phase:'prepare',players:[p,enemy]}));
  await page.locator('[data-action="choose-prep:2"]').click();await page.locator('[data-action="choose-recall:8"]').click();
  const gap=await page.evaluate(()=>document.querySelector('[data-action="ready"]').getBoundingClientRect().top-document.querySelector('.pvp-actions').getBoundingClientRect().bottom);
  assert.ok(gap>=8,`Preparation action gap: ${gap}`);
 });
 await capture('recon-career-card-picker',async()=>{
  const p={...own,faction:'Boffin',hand:[2,5,7,9,13],handCount:5,played:[],cp:5};
  await render(fixture('recon',{phase:'prepare',players:[p,{...enemy,played:[]}],recon:{enemyHand:[3,4,6,11,14],canSabotage:true}}));
  assert.equal(await page.locator('#board .v11-recon-zone .card').count(),10);
  assert.equal(await page.locator('#board select').count(),0);
  assert.equal(await page.locator('#board .recon-action-dock').count(),0);
  await page.locator('[data-action="recon-enemy:3"]').click();
  await page.locator('[data-action="recon-own:0"]').click();
  const dock=page.locator('.recon-action-dock');
  assert.match(await dock.innerText(),/Systems Sabotage/);
  assert.equal(await page.locator('.v11-recon-zone .mark').count(),2);
  assert.ok(await dock.locator('[data-value="sabotage"]').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}));
  const submitted=await page.evaluate(()=>window.__submittedActions?.filter(x=>x.action==='recon').length||0);
  assert.equal(submitted,0);
  await dock.locator('[data-value="sabotage"]').click();
  await page.waitForFunction(()=>window.__submittedActions?.some(x=>x.action==='recon'&&x.ownRank===2&&x.enemyRank===11&&x.sabotage===true));
 });
 await capture('career-style-resolve',async()=>{
  const result={round:3,scores:[28,20],life:[11,0],damage:[0,8],blocked:[0,0],details:[{base:26,faction:2,upgrade:0,total:28},{base:20,faction:0,upgrade:0,total:20}],cards:[own.played,enemy.played],abilities:[null,null]};
  const m=fixture('resolve',{phase:'resolve',result,players:[own,{...enemy,life:0}],clock:{stage:'resolve',deadline:new Date(Date.now()+12000).toISOString(),proceeded:[false,false],resolveProceed:true}});
  await render(m);
  await page.locator('#pvp-debrief[open]').waitFor({state:'visible'});
  assert.equal(await page.locator('#board .arena-side').count(),2);
  assert.equal(await page.locator('#pvp-debrief .quick-debrief h2').innerText(),'Engagement won');
  assert.match(await page.locator('#pvp-report-clock').innerText(),/Auto continue/);
  assert.match(await page.locator('#board .fx-score').innerText(),/28/);
  assert.equal(await page.locator('.clarity-resolve-actions').count(),0);
  await page.getByRole('button',{name:'Back to battlefield'}).click();
  await render(m);assert.equal(await page.locator('#pvp-debrief[open]').count(),0);
  await page.getByRole('button',{name:'Open engagement debrief'}).click();
  await page.screenshot({path:resolve(captureDir,'career-style-resolve-dialog.png'),fullPage:true,animations:'disabled'});
  await page.locator('#pvp-continue').click();
  await page.waitForFunction(()=>document.getElementById('pvp-continue')?.textContent.includes('Waiting for opponent'));
  assert.equal(await page.locator('#pvp-continue').isDisabled(),true);
  // An authoritative next phase closes the modal without skipping network progression.
  await render(fixture('prepare',{phase:'prepare',round:4}));
  assert.equal(await page.locator('#pvp-debrief').isVisible(),false);
 });
 await capture('command-final-round',async()=>{
  const p={...own,life:9,cp:20,shop:[{id:'regen',name:'Regeneration',cost:2,owned:true,desc:'Restore 2 HP.'},{id:'restore',name:'Restore',cost:10,owned:false,desc:'Restore HP.'}]};
  await render(fixture('command',{round:5,phase:'shop',players:[p,enemy]}));
  assert.match(await page.locator('.v11-recon-advice').innerText(),/Regeneration/);
  assert.doesNotMatch(await page.locator('.v11-recon-advice').innerText(),/Restore ·/);
  await page.getByText('Save CP & continue',{exact:true}).scrollIntoViewIfNeeded();assert.ok(await page.getByText('Save CP & continue',{exact:true}).isVisible());
 });
 for(const [outcome,winner] of [['victory',0],['defeat',1]]){
  await capture(outcome,async()=>{
   await render(fixture('end',{round:5,phase:'end',winner,cpStatuses:[{id:'boomerang',state:'resolved',side:1,title:'ENEMY BOOMERANG ACTIVATED',detail:'CARD RETURNED'}],players:[{...own,life:winner===0?4:0},{...enemy,life:winner===1?4:0}]},{status:'finished',id:'visual-result-'+outcome}));
   await page.locator('.pvp-end button[data-action="return-lobby"]').scrollIntoViewIfNeeded();
   assert.equal((await page.locator('.pvp-end h2').innerText()).toUpperCase(),outcome.toUpperCase());
   assert.equal(await page.locator('#board>.cp-status-rail,#board>.cp-status-stack').count(),0);assert.equal(await page.locator('.pvp-end .cp-status-recap').count(),1);
   assert.equal(await page.locator('#board>.table-layout').isVisible(),false);
   await page.getByText('Match details',{exact:true}).click();
   await page.getByRole('button',{name:'Review final battlefield'}).click();
   const sizes=await rectMetrics();assert.ok(sizes.rows.every(Boolean)&&!sizes.rowCardsOverlap);assert.ok(Math.min(...sizes.cardWidths)>=85,JSON.stringify(sizes));
   await page.getByRole('button',{name:'Back to results'}).click();
   await page.locator('.pvp-end button[data-action="return-lobby"]').scrollIntoViewIfNeeded();
   assert.ok(await page.locator('.pvp-end button[data-action="return-lobby"]').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}));
  });
 }
 // Real-device regression from the Boffin vs Afton Down playtest: a
 // multi-effect combat hand must be reachable by user scrolling, not DOM focus.
 const scrollCDP=engine==='chromium'?await page.context().newCDPSession(page):null;
 if(scrollCDP)await scrollCDP.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 for(const [width,height] of [[390,844],[375,667],[320,568],[768,850],[1024,700]]){
  await page.setViewportSize({width,height});
  await capture('armed-sabotage-scroll-'+width+'x'+height,async()=>{
   const p={...own,faction:'Boffin',hand:[3,11,12,13],legalRanks:[3,11,12,13],handCount:4,played:[6],sabotageArmed:true};
   const opp={...enemy,faction:'Afton Down',played:[2],handCount:3};
   await render(fixture('combat',{players:[p,opp],cpStatuses:[
    {id:'warp-world',state:'active',side:1,title:'WARP WORLD ACTIVE',detail:'LOWEST SCORE WINS'},
    {id:'advanced-recon',state:'resolved',side:0,title:'YOUR ADVANCED RECON RESOLVED',detail:'ONE CARD DISCARDED FROM EACH HAND'}]}));
   const hand=page.locator('#board .hand button[data-action="play:13"]');
   await hand.waitFor({state:'attached'});
   assert.match(await page.locator('#board .hand .sabotage-guide').innerText(),/Systems Sabotage armed/);
   const board=page.locator('#board');
   await board.evaluate(el=>{el.scrollTop=0});
   const before=await board.evaluate(el=>({top:el.scrollTop,range:el.scrollHeight-el.clientHeight,rect:el.getBoundingClientRect().toJSON()}));
   if(width<600&&before.range>2){
    // Require a complete native scroll to the bottom. Chromium uses touch
    // gestures; WebKit uses native keyboard paging in the Linux test harness.
    if(scrollCDP){
     const x=Math.round(before.rect.x+before.rect.width*.5),a=Math.round(before.rect.y+before.rect.height*.78),b=Math.round(before.rect.y+before.rect.height*.25);
     for(let swipe=0;swipe<4;swipe++){
      await scrollCDP.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:a,id:1}]});
      for(let i=1;i<=8;i++){await scrollCDP.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(a+(b-a)*i/8),id:1}]});await page.waitForTimeout(18)}
      await scrollCDP.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(250);
      if(await board.evaluate(e=>e.scrollHeight-e.clientHeight-e.scrollTop<=4))break;
     }
    }else{
     // WebKit's Linux automation cannot send native iOS swipe input. Exercise
     // its native scroll with keyboard paging; the board is focusable only in
     // the harness to keep this test independent of browser focus heuristics.
     await board.evaluate(e=>{e.tabIndex=-1;e.focus({preventScroll:true})});
     for(let i=0;i<6;i++){
      await page.keyboard.press('PageDown');await page.waitForTimeout(250);
      if(await board.evaluate(e=>e.scrollHeight-e.clientHeight-e.scrollTop<=4))break;
     }
    }
    await page.waitForFunction(()=>{const e=document.querySelector('#board');return e.scrollHeight-e.clientHeight-e.scrollTop<=5&&e.scrollTop>0});
   }
   // On wide displays the hand may have its own scroll range by design.
   if(width>=600)await hand.scrollIntoViewIfNeeded();
   const visible=await hand.evaluate(e=>{const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return {full:b.top>=0&&b.bottom<=innerHeight+1,hit:!!document.elementFromPoint(x,y)?.closest('button[data-action="play:13"]'),width:b.width}});
   assert.ok(visible.full&&visible.hit&&visible.width>=42,JSON.stringify({visible,before}));
   if(width>=900&&height<=760){
    const hud=await page.locator('#board .platform-board').evaluate(e=>{
     const h=e.querySelector('.platform-own'),en=e.querySelector('.platform-enemy'),hand=e.querySelector('.hand');
     return {playerBottom:h.getBoundingClientRect().bottom,enemyBottom:en.getBoundingClientRect().bottom,playerTop:h.getBoundingClientRect().top,handTop:hand.getBoundingClientRect().top,playerOverflow:h.scrollHeight-h.clientHeight}
    });
    assert.ok(hud.playerBottom<=hud.handTop+1&&hud.enemyBottom<=hud.playerTop+1,JSON.stringify(hud));
   }
   const actionCount=await page.evaluate(()=>window.__submittedActions?.length||0);
   await hand.click();
   await page.waitForFunction(n=>(window.__submittedActions?.length||0)>n,actionCount);
   await page.waitForFunction(()=>document.getElementById("notice").textContent==="Connected");
   return {width,height,before,visible,after:await board.evaluate(e=>e.scrollTop)};
  });
 }
 if(scrollCDP){await scrollCDP.send('Emulation.setTouchEmulationEnabled',{enabled:false});await scrollCDP.detach()}
 // Patch Notes is usable even when remote history cannot be loaded.
 await capture('patch-notes',async()=>{
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(async()=>{
   const {createPatchDialog}=await import('./patch-notes-v1115.mjs?v=1218');
   window.__patchDialog=createPatchDialog();window.__patchDialog.open();
  });
  const dialog=page.locator('.patch-notes-dialog');
  await dialog.locator('.patch-latest summary').waitFor();
  const latest=JSON.parse(readFileSync('patch-notes.json','utf8'))[0];
  const latestText=await dialog.locator('.patch-latest').innerText();
  assert.ok(latestText.includes('v'+latest.version+' · '+latest.title),latestText);
  assert.ok(latestText.includes(latest.changes[0]),latestText);
  const bounds=await dialog.locator('.patch-scroll').evaluate(e=>({height:e.clientHeight,total:e.scrollHeight}));
  assert.ok(bounds.height>120&&bounds.total>bounds.height,JSON.stringify(bounds));
  assert.ok(await dialog.locator('.patch-close').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}));
  assert.equal(await dialog.locator('details[open]').count(),1);
  await dialog.locator('input').fill('boomerang 6 CP');
  await dialog.getByText('v1.2.15 · Boomerang balance adjustment',{exact:true}).waitFor();
  assert.match(await dialog.innerText(),/costs 6 CP/);
  await dialog.locator('input').fill('not-a-real-ability-q8');
  assert.equal(await dialog.locator('.patch-empty').isVisible(),true);
  await dialog.locator('input').fill('');
  await page.setViewportSize({width:320,height:568});
  assert.ok(await dialog.locator('.patch-close').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1));
  assert.equal(await page.locator('.war-comms-trigger').count(),0);
  await page.setViewportSize({width:390,height:844});
  return bounds;
 });
 await page.locator('.patch-close').click();
 assert.equal(await page.locator('.patch-notes-dialog').isVisible(),false);
 assert.deepEqual(errors,[]);
 assert.deepEqual(failures,[]);
 console.log('Visual Warfare regression passed: '+results.length+' screenshots, '+engine);
}finally{
 writeFileSync(resolve(captureDir,'results.json'),JSON.stringify({engine,results,failures},null,2));
 await browser.close();server.close();
}
