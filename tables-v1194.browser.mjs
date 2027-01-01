import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {startTableMatch,tableMatchView,applyTableAction,advanceTableClock} from './supabase/functions/suits-pvp/tables-engine.mjs';
import {crystal} from './new-races-v1109.mjs';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const browserEngine=process.env.VISUAL_ENGINE||'chromium';
const visualOutput=resolve(process.env.VISUAL_OUTPUT||'tables-review',browserEngine);
const root=resolve('.');
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const html=readFileSync('tables-lab.html','utf8');
const anchor='<script type="module">\nimport {createMatchAppearance}';
assert.ok(html.includes(anchor),'Tables application anchor changed');
// Actual styling and battlefield module; no live API, auth, or player data.
const fixtureHTML=html.slice(0,html.indexOf(anchor))+`<script type="module">
import {mountTableBattlefield} from './tables-battlefield.mjs?v=1196';
import {installCardPrintPreference} from './card-print-preference-v1239.mjs?v=1239';
installCardPrintPreference();
document.body.classList.add('tables-in-match');document.body.dataset.screen='combat';
document.querySelector('#tables-loading').hidden=true;
const app=document.querySelector('#app');
const battle=mountTableBattlefield(app,{send:async body=>{window.actions.push(body);if(window.nextSnapshot)battle.update(window.nextSnapshot);return true},clock:()=>{},openRules:()=>{},reward:async()=>150,progression:async()=>({progression:{accountXp:150,factionXp:{Crystalline:150}}}),advisorEnabled:()=>true,rankName:n=>n});
window.actions=[];window.draw=s=>{battle.update(s);const clock=document.querySelector('#match-clock');if(clock){clock.textContent=s.match.deadline==null?'':clock.closest('.table-duel-clock')?'00:15':'15s'}};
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
const browser=await (browserEngine==='webkit'?webkit:chromium).launch({headless:true,...(browserEngine==='chromium'?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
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
 assert.equal(await page.locator('#tables-connection').isVisible(),false);
 assert.equal(await page.locator('.table-fog-inline').isVisible(),true);
 assert.equal(await page.locator('dialog[open]').count(),0);
 assert.equal(await page.locator('.table-hand-fixed button.card:enabled').count(),5);
 assert.equal(await page.locator('.table-battle .v11-advice').count(),1);
 // Verify interaction while Dense Fog is active.
 const initial=engine,rank=engine.players[0].hand[0];
 engine=applyTableAction(engine,'p0',{type:'play',rank,version:engine.version},1001);
 await page.evaluate(s=>{window.nextSnapshot=s},snap());
 await page.locator('.table-hand-fixed button.card:enabled').first().click();
 await page.waitForFunction(()=>window.actions.some(x=>x.action==='play'));
 assert.equal(await page.locator('.table-battle .duel-layout .table-slot .card').count(),1);
 const button=page.locator('.table-hand-fixed .recall-deployment-card,[data-action="recall-deploy"]');
 assert.equal(await button.count(),0);assert.equal(await page.locator('.table-hand-fixed button.card').count(),4);
 mkdirSync(visualOutput,{recursive:true});
 for(const [w,h] of [[390,844],[768,1024],[1024,768]]){
  await page.setViewportSize({width:w,height:h});await page.evaluate(s=>window.draw(s),{...snap(),match:{...snap().match,recallDeployment:{index:0,slot:0,rank}}});
  assert.equal(await button.count(),0);assert.equal(await page.locator('.table-hand-fixed button.card').count(),4);
  await page.screenshot({path:resolve(visualOutput,'deployment-final-'+w+'x'+h+'.png'),animations:'disabled'});
 }
 const response=applyTableAction(engine,'p1',{type:'play',rank:engine.players.find(p=>p.id==='p1').hand[0],version:engine.version},1002);
 await page.evaluate(s=>window.draw(s),{...snap(),match:{id:'match-fixture',...tableMatchView(response,'p0')}});
 assert.equal(await button.count(),0);assert.equal(await page.locator('.table-hand-fixed button.card:enabled').count(),4);
 assert.equal(await page.evaluate(()=>window.actions.some(x=>x.action==='recall-deploy')),false);
 engine=initial;await page.evaluate(s=>window.draw(s),snap());
 await page.setViewportSize({width:390,height:844});

 // Real growth atlases on the actual UI, across every threshold.
 const growth=snap();growth.match.round=2;growth.match.turn='p0';growth.match.fog.active=false;growth.match.ownHand=[crystal(7,1),crystal(8,1),crystal(10,1)];growth.match.ownLegal=[...growth.match.ownHand];
 await page.evaluate(async()=>{
  const urls=['7-8','8-10','10-12'].map(x=>'./assets/crystalline-first-edition-v1191/growth-'+x+'-v1194.webp');
  for(const url of urls){let img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==1260||img.naturalHeight!==1800)throw Error('Invalid sprite dimensions')}
 });
 await page.evaluate(s=>window.draw(s),growth);
 await page.waitForFunction(()=>document.querySelectorAll('.crystal-morph-layer').length===3,{},{timeout:500});
 assert.equal(await page.locator('.table-hand-fixed .suits-print-top .suits-print-value').allTextContents().then(a=>a.join(',')),'9,10,12');
 const sprite=page.locator('.crystal-morph-layer').first();
 const first=await sprite.evaluate(n=>getComputedStyle(n).backgroundPosition);
 await page.waitForFunction(before=>{const n=document.querySelector('.crystal-morph-layer');return n&&getComputedStyle(n).backgroundPosition!==before},first,{timeout:800,polling:20});
 await page.waitForTimeout(850);
 assert.equal(await page.locator('.crystal-morph-layer').count(),0);
 await page.evaluate(s=>window.draw(s),growth);
 assert.equal(await page.locator('.crystal-morph-layer').count(),0,'Polling must not replay growth');
 await page.emulateMedia({reducedMotion:'reduce'});
 growth.match.round=3;
 await page.evaluate(s=>window.draw(s),growth);
 assert.equal(await page.locator('.crystal-morph-layer').count(),0);
 const finished=snap();finished.match.phase='finished';finished.match.winner='p0';finished.match.draw=false;finished.match.deadline=null;finished.match.ownHand=[];finished.match.ownLegal=[];
 await page.evaluate(s=>window.draw(s),finished);
 await page.locator('.table-match-summary .result-hero').waitFor({state:'visible'});
 assert.match(await page.locator('.table-match-summary h2').innerText(),/Victory/i);
 await page.locator('.table-match-summary .result-xp-number').waitFor();assert.match(await page.locator('.table-match-summary .result-xp-number').innerText(),/150 XP/);
 assert.equal(await page.locator('.table-match-summary .result-disclosure[open]').count(),0);
 await page.getByRole('button',{name:'Return to lobby'}).waitFor({state:'visible'});
 assert.equal(await page.locator('.table-hand-fixed').isVisible(),false);
 await page.screenshot({path:resolve(visualOutput,'tables-results.png'),animations:'disabled'});
 assert.deepEqual(errors,[]);
 console.log('Tables duel: real renderer, fog, deployment, all three growth transitions, no replay, reduced motion all pass.');
 await page.close();

 // True two-player Tables battlefield on tablet, desktop and controller handheld.
 for(const [kind,width,height,touch] of [['tablet',768,1024,true],['tablet',1024,768,true],['desktop',1600,900,false],['handheld',1280,800,true]]){
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'}),faults=[];
  p.on('pageerror',e=>faults.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  if(kind==='handheld')await p.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{value:()=>[{connected:true,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}]}));
  await p.goto(origin+'/fixture.html');await p.waitForFunction(()=>typeof window.draw==='function');
  const seats=['Diamonds','Verd'].map((f,i)=>({id:'p'+i,player:'p'+i,name:'Player '+i,faction:f,active:true,ready:true}));
  let state=startTableMatch(seats,{now:1000,rng:()=>.1,arsenal:true,careerFlow:true,specialized:true,universal:true});
  const view=()=>({room:{id:'table-'+kind,name:'Fixture',host:'p0',status:'locked'},me:'p0',seats,match:{id:'table-'+kind,...tableMatchView(state,'p0')}});
  await p.evaluate(s=>window.draw(s),view());assert.equal(await p.locator('body').getAttribute('data-suits-layout'),kind);
  const cards=await p.locator('.duel-layout .table-slot,.table-hand-fixed .card').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}}));
  assert.ok(cards.length>=11&&cards.every(r=>r.w>=20&&r.h>=25&&r.x>=-1&&r.y>=-1&&r.x+r.w<=width+1&&r.bottom<=height+1),JSON.stringify({kind,cards}));
  assert.equal(await p.locator('.platform-history .platform-match-row').count(),4);
  if(kind==='handheld'){const footer=await p.locator('.platform-controller').boundingBox();assert.ok(footer&&footer.y+footer.height<=height+1,JSON.stringify({kind,footer}));assert.ok(cards.every(r=>r.bottom<=footer.y+1),JSON.stringify({kind,cards,footer}));}
  mkdirSync(visualOutput,{recursive:true});await p.screenshot({path:resolve(visualOutput,'SUITS-Tables-'+kind+'-'+width+'x'+height+'.png')});
  const rank=state.players[0].hand[0];state=applyTableAction(state,'p0',{type:'play',rank,version:state.version},1001);
  await p.evaluate(s=>window.nextSnapshot=s,view());await p.locator('.table-hand-fixed button.card:enabled').first().click();
  await p.waitForFunction(()=>window.actions.some(x=>x.action==='play'));assert.equal(await p.locator('.duel-layout .table-slot .card').count(),1);assert.deepEqual(faults,[]);await p.close();
 }
 // Real engine, three different table sizes and phone/tablet dimensions.
 for(const [count,width,height] of [[3,390,844],[4,375,812],[5,320,568],[5,768,1024],[4,844,390]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
  if(count===5)await p.addInitScript(()=>localStorage.setItem('suits.card.print','large'));
  p.setDefaultTimeout(7000);const faults=[];p.on('pageerror',e=>faults.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await p.goto(origin+'/fixture.html');await p.waitForFunction(()=>typeof window.draw==='function');
  assert.equal(await p.locator('html').getAttribute('data-card-print'),count===5?'large':'standard');
  const seats=Array.from({length:count},(_,i)=>({id:'p'+i,player:'p'+i,name:['The Avador','Josh','NoelenMun','Law and order','Logan'][i],faction:['Crystalline','Afton Down','Boffin','Diamonds','Verd'][i],active:true,ready:true}));
  let state=startTableMatch(seats,{now:1000,rng:()=>.1,arsenal:true,careerFlow:true,specialized:true,universal:true});
  let now=1000;
  const view=()=>({room:{id:'fixture-'+count,name:'Josh’s Table',host:'p0',status:'locked'},me:'p0',seats,match:{id:'match-'+count,...tableMatchView(state,'p0')}});
  const draw=async()=>p.evaluate(s=>window.draw(s),view());
  assert.equal(state.phase,'targeting');await draw();
  const board=p.locator('.table-battle');
  assert.equal(await board.getAttribute('data-focus'),'false');
  assert.equal(await p.locator('.table-target-button:visible').count(),count-1);
  assert.deepEqual(await p.locator('.table-opponents .v11-side').allTextContents(),seats.slice(1).map(s=>s.name));
  assert.equal(await p.locator('.table-target-prompt strong').innerText(),'CHOOSE YOUR TARGET');
  const fit=async(sel)=>{const boxes=await p.locator(sel).evaluateAll(ns=>ns.map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:r.width,h:r.height}}));assert.ok(boxes.length,sel);for(const b of boxes){assert.ok(b.w>0&&b.h>0&&b.top>=-1&&b.bottom<=height+1&&b.left>=-1&&b.right<=width+1,JSON.stringify({sel,width,height,b}))}};
  await fit('.table-target-button:visible');
  const blocked=await p.locator('.table-target-button:visible').evaluateAll(ns=>ns.filter(n=>{const r=n.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !n.contains(h)}).map(n=>n.getAttribute('aria-label')));
  assert.deepEqual(blocked,[],'All targets must be tappable at '+width+'×'+height);
  const target=p.getByRole('button',{name:'Target Josh',exact:true});
  await target.click();
  assert.equal(await p.getByRole('button',{name:'Selected target: Josh',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await board.getAttribute('data-focus'),'false','Preview is not a confirmed target');
  assert.equal(await p.evaluate(()=>window.actions.length),0);
  await p.evaluate(()=>window.chosenField=document.querySelector('.table-seat.target .table-field'));
  // Lock target only after receiving authoritative snapshot.
  state=applyTableAction(state,'p0',{type:'target',target:'p1',version:state.version},++now);
  assert.ok(!('targets' in view().match),'Other selections must stay private');
  await p.evaluate(s=>window.nextSnapshot=s,view());
  await p.getByRole('button',{name:'Lock target: Josh'}).click();
  await p.waitForFunction(()=>document.querySelector('.table-battle').dataset.focus==='true');
  assert.equal(await p.locator('.duel-layout .table-locked-hud').count(),1);
  assert.equal(await p.evaluate(()=>document.querySelector('.duel-layout .arena-side .table-field')===window.chosenField),true,'Move, do not clone the real seat');
  assert.equal(await p.locator('.table-background-seats .table-seat:visible').count(),count-2);
  assert.equal(await p.locator('.table-target-button:visible').count(),0);
  assert.equal(await p.evaluate(()=>window.actions.filter(a=>a.action==='target').length),1);
  await p.waitForTimeout(400);
  await fit('.duel-layout .arena-side:first-child .table-field');await fit('.table-background-seats .table-seat:visible');
  // Other commanders lock without revealing their targets. Combat remains focused.
  for(let i=1;i<count;i++)state=applyTableAction(state,'p'+i,{type:'target',target:'p0',version:state.version},++now);
  assert.equal(state.phase,'combat');await draw();
  assert.equal(await board.getAttribute('data-focus'),'true');
  await fit('.duel-layout .arena-side:first-child .table-field');await fit('.duel-layout .arena-side:nth-of-type(2) .table-field');
  const proportions=await p.locator('.duel-layout .arena-side .table-slot').evaluateAll(ns=>ns.map(n=>{const r=n.getBoundingClientRect();return [r.width,r.height]}));for(const [w,h] of proportions)assert.ok(w>10&&Math.abs(w/h-18/25)<.025,JSON.stringify({width,height,w,h}));assert.ok(Math.abs(proportions[0][0]-proportions[3][0])<2,'Both sides must have equal card sizes');
  if(height>width){const geom=await p.locator('.duel-layout').evaluate(n=>({width:n.getBoundingClientRect().width,board:n.parentElement.getBoundingClientRect().width,hud:n.querySelector('.table-locked-hud').getBoundingClientRect().height,arena:n.querySelector('.arena').getBoundingClientRect().height}));assert.ok(geom.width>geom.board*.85&&geom.hud<100&&geom.arena>geom.hud*1.4,JSON.stringify({width,height,geom}));if(height>=800&&proportions[0][0]<45){mkdirSync('tables-review',{recursive:true});await p.screenshot({path:'tables-review/diagnostic-'+count+'.png'});const debug=await p.locator('.duel-layout').evaluate(n=>[n,...n.querySelectorAll(':scope > *, .arena-side, .table-field, .table-slot')].filter(x=>x.getBoundingClientRect().height).map(x=>{const r=x.getBoundingClientRect(),cs=getComputedStyle(x);return {class:x.className,w:r.width,h:r.height,rows:cs.gridTemplateRows,cols:cs.gridTemplateColumns,display:cs.display,height:cs.height,maxHeight:cs.maxHeight,minHeight:cs.minHeight,flex:cs.flex,align:cs.alignItems,container:cs.containerType}}));console.log(JSON.stringify({width,height,geom,proportions,debug}));}if(height>=800)assert.ok(proportions[0][0]>=60,'Battlefield cards too small');}
  assert.equal(await p.locator('.table-hand-fixed .card:enabled').count(),5);
  // A real play via the UI lands in the original player field.
  const rank=state.players[0].hand[0];state=applyTableAction(state,'p0',{type:'play',rank,version:state.version},++now);
  await p.evaluate(s=>window.nextSnapshot=s,view());
  await p.locator('.table-hand-fixed .card:enabled').first().click();
  await p.waitForFunction(()=>window.actions.some(a=>a.action==='play'));
  assert.equal(await p.locator('.duel-layout .arena-side:nth-of-type(2) .table-slot .card').count(),1);
  if(count===4&&width===375){while(state.players[1].played.length<2){const actor=state.players.find(x=>x.id===state.turn);state=applyTableAction(state,actor.id,{type:'play',rank:actor.hand[0],version:state.version},++now)}await draw();await p.waitForTimeout(350);mkdirSync('tables-review',{recursive:true});await p.screenshot({path:'tables-review/SUITS-Tables-Refined-Combat.png'});}
  // Resolve using authoritative engine actions; opponents play their highest card.
  while(state.phase==='combat'){
   const actor=state.turn,player=state.players.find(x=>x.id===actor);
   const ranks=[...player.hand].sort((a,b)=>actor==='p0'?a-b:b-a);
   state=applyTableAction(state,actor,{type:'play',rank:ranks[0],version:state.version},++now);
  }
  assert.equal(state.phase,'reveal');await draw();
  assert.equal(await p.locator('.table-attack-overlay').count(),0);
  assert.ok(Object.values(state.result.damage).some(n=>n>0),'Fixture must deal damage');
  assert.ok(await p.locator('.table-damage-impact:visible').count()>0);
  await p.locator('.table-engagement-debrief[open]').waitFor();
  assert.equal(await p.locator('.table-damage-report').getAttribute('open'),'');
  assert.equal(await p.locator('.table-damage-report .table-debrief-row').count(),count);
  await p.getByRole('button',{name:'Back to battlefield'}).click();
  await p.getByRole('button',{name:'Open engagement debrief'}).click();
  await p.locator('.table-engagement-debrief[open]').waitFor();
  await p.getByRole('button',{name:'Back to battlefield'}).click();
  await p.waitForTimeout(1550);
  await draw();assert.equal(await p.locator('.table-engagement-debrief[open]').count(),0);assert.equal(await p.locator('.table-damage-impact').count(),0,'Poll must not replay damage');
  // Next engagement (or match end) returns to the unfocused layout.
  state=advanceTableClock(state,state.deadline,()=>.1);now=state.updatedAt;await draw();
  assert.equal(await board.getAttribute('data-focus'),'false');
  assert.deepEqual(faults,[]);
  await p.close();
  console.log('Tables '+count+' seats '+width+'×'+height+': target, lock, focus, deployment, damage report and reset pass');
 }
}finally{await browser.close();await new Promise(r=>server.close(r))}
