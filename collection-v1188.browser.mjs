import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

const engine=process.env.VISUAL_ENGINE||'chromium',dir=resolve(process.env.VISUAL_OUTPUT||'visual-results',engine,'collection');
mkdirSync(dir,{recursive:true});
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=createServer((req,res)=>{
 const path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
const results=[],failures=[],errors=[];
const sample=(exclusive=false,empty=false)=>({uid:exclusive?'fixture-original-owner':'fixture-ordinary',cards:empty?[]:['Diamonds','Verd','Afton Down'].flatMap(faction=>Array.from({length:13},(_,i)=>({
 faction,edition:1,serial:exclusive?1:2,card_count:13,card_position:i+1,owner_user_id:exclusive?'fixture-original-owner':'fixture-ordinary',art_variant:exclusive&&faction==='Verd'?'joshua-relic':'standard',
 foil_positions:exclusive&&faction==='Verd'&&[1,11,12,13].includes(i+1)?[i+1]:[],awarded_at:'2026-12-19T00:00:00Z'
})))});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 let fixture=sample();
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(!url.startsWith(base))return route.abort(); // no live accounts or backend mutations
  if(new URL(url).pathname!='/collection-v1165.html')return route.continue();
  let h=readFileSync('collection-v1165.html','utf8');
  const anchor='api=accounts(localStorage,()=>{}),collection=createDiamondCollection(api)';
  assert.ok(h.includes(anchor),'Collection API anchor changed');
  h=h.replace(anchor,'api=Object.assign(accounts(localStorage,()=>{}),{auth:async()=>window.__collectionFixture.uid?{user:{id:window.__collectionFixture.uid}}:null,collectibleCards:async()=>window.__collectionFixture,collectibleCardLegacy:async()=>{window.__legacyCalls++;throw Error("No legacy reads expected")}}),collection=createDiamondCollection(api)');
  h=h.replace('<script type="module">','<script>window.__collectionFixture='+JSON.stringify(fixture)+';window.__legacyCalls=0;</script><script type="module">');
  return route.fulfill({contentType:'text/html',body:h});
 });
 async function open(next=sample()){
  fixture=next;await page.goto(base+'/collection-v1165.html');await page.locator('#filters').waitFor({state:'visible'});
  await page.evaluate(()=>document.fonts.ready);
 }
 async function checkCards(n,{baseCards=false}={}){
  const cards=page.locator('#gallery .card');assert.equal(await cards.count(),n);
  const metrics=await cards.evaluateAll(async els=>{
   await Promise.all(els.flatMap(e=>[...e.querySelectorAll('img')]).map(i=>i.decode().catch(()=>{})));
   return els.map(e=>{const r=e.getBoundingClientRect(),p=e.querySelector('.pip'),c=e.querySelector('.corner');return {width:r.width,height:r.height,base:e.classList.contains('base-deck-card'),art:e.classList.contains('collector-boffin')||e.classList.contains('crystalline-illustrated'),id:e.dataset.collectorId??null,images:[...e.querySelectorAll('img')].map(i=>i.complete&&i.naturalWidth>0),pip:p?getComputedStyle(p).visibility:null,corner:c?getComputedStyle(c).visibility:null,font:c?getComputedStyle(c).fontFamily:null}})
  });
  assert.ok(metrics.every(m=>m.width>0&&Math.abs(m.width/m.height-.7)<.04&&m.images.every(Boolean)),JSON.stringify(metrics));
  if(baseCards)assert.ok(metrics.every(m=>m.base&&!m.id&&(m.art?m.pip==='hidden'&&m.corner==='hidden':(m.pip===null||m.pip==='visible')&&(m.corner===null||m.corner==='visible'&&m.font.includes('Suits Stencil')))),JSON.stringify(metrics));
  // Compare computed geometry using the production Collection CSS, not a mock card.
  const printMetrics=await cards.evaluateAll(els=>els.map(card=>{
   const frame=card.querySelector('.suits-print-frame'),top=frame?.querySelector('.suits-print-top'),bottom=frame?.querySelector('.suits-print-bottom'),value=top?.querySelector('.suits-print-value'),symbol=top?.querySelector('.suits-print-symbol');
   if(!frame||!top||!bottom||!value||!symbol)return {missing:true,card:card.getAttribute('aria-label')};
   const f=frame.getBoundingClientRect(),t=top.getBoundingClientRect(),b=bottom.getBoundingClientRect(),s=symbol.getBoundingClientRect();
   return {card:card.getAttribute('aria-label'),width:f.width,rank:parseFloat(getComputedStyle(value).fontSize)/f.width,pip:s.width/f.width,font:getComputedStyle(value).fontFamily,topX:(t.left-f.left)/f.width,bottomX:(f.right-b.right)/f.width,topY:(t.top-f.top)/f.height,bottomY:(f.bottom-b.bottom)/f.height,mirror:bottom.innerHTML===top.innerHTML,rotate:getComputedStyle(bottom).transform};
  }));
  for(const m of printMetrics){
   assert.ok(!m.missing,JSON.stringify(m));assert.ok(m.font.includes('Suits Stencil'),JSON.stringify(m));
   assert.ok(Math.abs(m.rank-Math.max(.13,11/m.width))<.004,JSON.stringify(m));assert.ok(Math.abs(m.pip-Math.max(.10,7/m.width))<.004,JSON.stringify(m));
   assert.ok(Math.abs(m.topX-.03)<.006&&Math.abs(m.bottomX-.03)<.006,JSON.stringify(m));
   assert.ok(Math.abs(m.topY-.035)<.006&&Math.abs(m.bottomY-.035)<.006&&m.mirror,JSON.stringify(m));
   assert.match(m.rotate,/matrix\(-1, 0, 0, -1,/);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 }
 async function capture(name,fn){
  try{await fn();await page.screenshot({path:resolve(dir,name+'.png'),animations:'disabled'});results.push({name,passed:true})}
  catch(e){failures.push(name+': '+e.message);results.push({name,passed:false,error:e.message});await page.screenshot({path:resolve(dir,name+'-failure.png'),animations:'disabled'}).catch(()=>{})}
 }
 await open();
 await capture('all-factions',async()=>{
  assert.deepEqual(await page.locator('#faction option').evaluateAll(o=>o.map(x=>x.value)),['','Afton Down','Alien Collective','Boffin','Crystalline','Diamonds','Verd']);
  assert.equal(await page.locator('#gallery .card').count(),78);
  const filters=await page.locator('#filters select').evaluateAll(els=>els.map(el=>{
   const c=getComputedStyle(el);
   return {appearance:c.getPropertyValue('appearance')||c.getPropertyValue('-webkit-appearance'),bg:c.backgroundColor,fg:c.color,scheme:c.colorScheme}
  }));
  assert.ok(filters.every(f=>f.appearance==='none'&&f.bg==='rgb(33, 33, 36)'&&f.fg==='rgb(244, 241, 237)'&&f.scheme==='dark'),JSON.stringify(filters));
  assert.match(await page.locator('#detail').innerText(),/39 \/ 39 owned cards.*39 \/ 39 base-deck previews/);
 });
 for(const f of ['Boffin','Alien Collective','Crystalline']){
  await capture(f.toLowerCase().replaceAll(' ','-')+'-mobile',async()=>{
   await page.selectOption('#faction',f);await checkCards(13,{baseCards:true});
   assert.match(await page.locator('#gallery h2').innerText(),/Not serialized or tradable/);
  });
 }
 await capture('crystalline-foil-preview',async()=>{
  await page.selectOption('#faction','Crystalline');
  const card=page.locator('#gallery .crystalline-illustrated').last();
  assert.equal(await card.locator('.suits-print-top .suits-print-value').innerText(),'12');
  await card.click();
  const dialog=page.locator('dialog.card-inspector[open]');
  await dialog.waitFor({state:'visible'});
  const toggle=dialog.locator('.card-inspect-foil-preview');
  assert.equal(await toggle.innerText(),'Preview foil');
  await toggle.click();
  assert.match(await dialog.locator('.crystal-face img').getAttribute('src'),/12-foil\.webp$/);
  await dialog.locator('.crystal-face img').evaluate(img=>img.decode());
  await toggle.click();
  assert.match(await dialog.locator('.crystal-face img').getAttribute('src'),/12\.webp$/);
  await dialog.locator('.card-inspect-stage').click();
  assert.match(await dialog.locator('.card-inspect-back').innerText(),/Collectible ID[\s\S]*Not available/);
  assert.equal(await page.evaluate(()=>window.__legacyCalls),0);
  await dialog.locator('.card-inspect-close').click();
  await page.locator('dialog.card-inspector').waitFor({state:'hidden'});
 });
 await capture('alien-inspector',async()=>{
  await page.selectOption('#faction','Alien Collective');await page.locator('#gallery .card').first().click();
  await page.locator('dialog.card-inspector[open]').waitFor({state:'visible'});
  await page.locator('.card-inspect-stage').click();assert.match(await page.locator('.card-inspect-back').innerText(),/Collectible ID[\s\S]*Not available/);
  assert.equal(await page.evaluate(()=>window.__legacyCalls),0);
 });
 await page.locator('.card-inspect-close').click();await page.locator('dialog.card-inspector').waitFor({state:'hidden'});
 await capture('base-edition-filter',async()=>{
  await page.selectOption('#faction','');await page.selectOption('#edition','base');
  assert.equal(await page.locator('#gallery .card').count(),39);
  assert.equal(await page.locator('#gallery [data-collector-id]').count(),0);
  await page.selectOption('#finish','foil');assert.equal(await page.locator('#gallery .card').count(),0);
  await page.selectOption('#finish','');
 });
 await page.selectOption('#edition','');
 await capture('ordinary-verd',async()=>{
  await page.selectOption('#faction','Verd');await checkCards(13);
  assert.equal(await page.locator('#gallery .collector-verd-genesis').count(),13);
  assert.equal(await page.locator('#gallery .collector-verd-genesis .collector-serial').count(),13);
  assert.equal(await page.locator('#gallery img[src*="verd-collector-v1170"]').count(),0);
  assert.equal(await page.locator('#gallery .collector-foil').count(),0);
  assert.equal(await page.locator('#gallery .verd-shofar').count(),0);
  assert.equal(await page.locator('#gallery [data-collector-id]').count(),13);
 });
 const foilVerd=sample();for(const c of foilVerd.cards)if(c.faction==='Verd'&&[1,11,12,13].includes(c.card_position))c.foil_positions=[c.card_position];
 await open(foilVerd);
 await capture('verd-genesis-foil-reduced-motion',async()=>{
  await page.selectOption('#faction','Verd');await page.selectOption('#finish','foil');await checkCards(4);
  assert.equal(await page.locator('#gallery .collector-verd-genesis.collector-foil').count(),4);
  assert.equal(await page.locator('#gallery img[src$="-foil.webp"]').count(),4);
  await page.locator('#gallery .card').first().click();
  await page.locator('dialog.card-inspector[open]').waitFor({state:'visible'});
  const face=page.locator('.card-inspect-front .collector-verd-genesis .collector-face');
  assert.equal(await face.evaluate(el=>getComputedStyle(el,'::before').display),'none');
 });
 await page.locator('.card-inspect-close').click();await page.locator('dialog.card-inspector').waitFor({state:'hidden'});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await capture('verd-genesis-foil-animated-inspector',async()=>{
  const loaded=page.waitForResponse(r=>r.url().includes('/verd-collector-v1191/14-animated.webp')&&r.ok());
  await page.locator('#gallery .card').first().click();await page.locator('dialog.card-inspector[open]').waitFor({state:'visible'});
  const face=page.locator('.card-inspect-front .collector-verd-genesis .collector-face');
  assert.match(await face.evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/14-animated\.webp/);
  await loaded;
 });
 await page.locator('.card-inspect-close').click();await page.locator('dialog.card-inspector').waitFor({state:'hidden'});
 await page.emulateMedia({reducedMotion:'reduce'});
 await open();
 await page.setViewportSize({width:768,height:1024});
 await capture('boffin-tablet',async()=>{await page.selectOption('#faction','Boffin');await checkCards(13,{baseCards:true})});
 await page.setViewportSize({width:390,height:844});
 await open(sample(true));
 await capture('exclusive-verd',async()=>{
  await page.selectOption('#faction','Verd');await checkCards(13);
  assert.equal(await page.locator('#gallery .collector-verd').count(),4);
  assert.equal(await page.locator('#gallery .collector-verd-genesis').count(),0);
  assert.equal(await page.locator('#gallery .verd-shofar').count(),9);
  assert.equal(await page.locator('#gallery img[src$="13-relic.webp"]').count(),1);
 });
 const issued=sample();issued.cards.push(...Array.from({length:13},(_,i)=>({faction:'Boffin',edition:1,serial:2,card_count:13,card_position:i+1,owner_user_id:issued.uid,foil_positions:[1,11,12,13].includes(i+1)?[i+1]:[]})));
 await open(issued);
 await capture('boffin-owned-first-edition',async()=>{
  await page.selectOption('#faction','Boffin');await checkCards(13);
  assert.equal(await page.locator('#gallery .collector-boffin[data-collector-id]').count(),13);
  assert.equal(await page.locator('#gallery .collector-boffin .collector-serial').count(),13);
  assert.equal(await page.locator('#gallery .collector-boffin.collector-foil').count(),4);
  await page.selectOption('#finish','foil');await checkCards(4);
  await page.locator('#gallery .card').first().click();
  await page.locator('dialog.card-inspector[open]').waitFor({state:'visible'});
  const preview=page.locator('.card-inspect-front .collector-boffin');
  assert.equal(await preview.count(),1);
  assert.equal(await preview.locator('.collector-face').evaluate(el=>getComputedStyle(el,'::before').display),'none');
  await page.locator('.card-inspect-close').click();
 });
 for(const faction of ['Alien Collective','Crystalline']){
  const alien=sample();alien.cards.push(...Array.from({length:13},(_,i)=>({faction,edition:1,serial:2,card_count:13,card_position:i+1,owner_user_id:alien.uid,foil_positions:[],card_id:faction.replaceAll(' ','').toUpperCase()+'-01-00002-'+String(i+1).padStart(2,'0')})));
  await open(alien);
  await capture(faction.toLowerCase().replaceAll(' ','-')+'-owned-first-edition',async()=>{
   await page.selectOption('#faction',faction);await checkCards(13);
   const ids=await page.locator('#gallery [data-collector-id]').evaluateAll(els=>els.map(e=>e.dataset.collectorId));
   assert.equal(new Set(ids).size,13);
   assert.equal(await page.locator(faction==='Alien Collective'?'#gallery .collective-serial':'#gallery .alien-collector-serial').count(),13);
   await page.locator('#gallery .card').first().click();
   await page.locator('dialog.card-inspector[open]').waitFor({state:'visible'});
   await page.locator('.card-inspect-stage').click();
   assert.match(await page.locator('.card-inspect-back').innerText(),new RegExp(ids[0]));
   await page.locator('.card-inspect-close').click();
  });
 }
 // Tablet collection should use the whole readable canvas and retain
 // inspect/flip actions at the end of a scrollable faction group.
 for(const [width,height,columns] of [[768,850,5],[1024,700,6]]){
  await page.setViewportSize({width,height});await open();
  await capture('tablet-collection-'+width+'x'+height,async()=>{
   await page.selectOption('#faction','Diamonds');await checkCards(13);
   const geometry=await page.locator('#gallery').evaluate(e=>({cols:getComputedStyle(e).gridTemplateColumns.split(' ').length,w:e.getBoundingClientRect().width}));
   assert.equal(geometry.cols,columns);assert.ok(geometry.w>width*.85,JSON.stringify(geometry));
   await page.locator('#gallery .card').last().scrollIntoViewIfNeeded();
   await page.locator('#gallery .card').last().click();
   const d=page.locator('dialog.card-inspector[open]');await d.waitFor({state:'visible'});
   await d.locator('.card-inspect-stage').click();await d.locator('.card-inspect-close').click();
  });
 }
 await page.setViewportSize({width:390,height:844});
 await open(sample(false,true));
 await capture('no-owned-cards',async()=>{
  assert.equal(await page.locator('#gallery .card').count(),39);
  assert.equal(await page.locator('#gallery [data-collector-id]').count(),0);assert.match(await page.locator('#detail').innerText(),/0 \/ 0 owned cards/);
 });
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
 console.log('Collection visual regression passed: '+results.length+' cases, '+engine);
}finally{writeFileSync(resolve(dir,'results.json'),JSON.stringify({engine,results,failures,errors},null,2));await browser.close();server.close()}
