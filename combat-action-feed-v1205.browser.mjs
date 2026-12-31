import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium';
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=createServer((req,res)=>{
 const path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
let page;
try{
 page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Fixture page error:',e.message)});
 await page.route('**/*',async route=>{
  const url=route.request().url();if(!url.startsWith(base))return route.abort();
  if(new URL(url).pathname!=='/accounts-v070.html')return route.continue();
  let h=readFileSync('accounts-v070.html','utf8').replace('void resumeSession();','/* fixture: no live session */');
  const anchor='</script></body></html>';assert.ok(h.includes(anchor));
  h=h.replace(anchor,`
 window.__abilityFixture=(kind)=>{
  cancelAbilityAction?.();cancelReactionAction?.();cancelReactionAction=null;clearTimeout(timer);epoch++;home=false;mode='career';fx=null;banner=false;flight=false;drawing=false;confirming=false;rewardRunning=false;reverseSlot=null;universalOwn=universalEnemy=null;soloClock.clear();lastScreen=null;rewardResult=null;
  document.documentElement.classList.remove('suits-booting');document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  $('home').hidden=true;$('game').hidden=false;$('game').inert=false;$('session-status').hidden=true;
  s=start(['Boffin','Verd'],{...standardRules(),life:100,universal:true,combatReactions:true,deckAbilities:[['advanced','ghost','reverse','systems-sabotage'],null]},()=>.3);
  s.round=3;s.leader=0;s.turn=0;announced=s.round;
  Object.assign(s.players[0],{cp:6,hand:[14,6,5,4,2],played:[],discard:[],deck:[]});
  Object.assign(s.players[1],{cp:1,hand:[13,7,3,8,9],played:[],discard:[],deck:[]});
  beginTrace(s,'test');
  if(kind==='duplicate-recon'){
   s.phase='prepare';s.players[0].ability='advanced';s.players[0].reconPending=true;s.players[0].hand=[2,2,5,7,9];s.players[1].hand=[9,9,7,8,12];
   reconEnemy=reconOwn=reconEnemySlot=reconOwnSlot=null;render();
  }else if(kind==='warp'){
   s.phase='prepare';s.players[0].ability='advanced';s.players[0].reconPending=true;s.players[1].ability='warp-world';trace(s,'purchase',1,{ability:'warp-world',cost:6});
   render();continueRecon();
  }else if(kind==='regen'){
   s.phase='shop';s.players[1].faction='Afton Down';s.players[1].pending='regen';s.players[1].life=8;s.players[1].deck=[4,5,6,7,8];next(s,()=>.3);render();presentAbilityUpdates(()=>render());
  }else if(kind==='collective-layout'){
   s.phase='play';s.turn=0;Object.assign(s.players[0],{faction:ALIEN,alienTier:'invasion',biomass:2,played:[DRONE,DRONE,QUEEN],hand:[DEMON,DRONE,DEMON,DRONE,DEMON]});Object.assign(s.players[1],{played:[13,7,3],hand:[8,9]});render();
  }else if(kind==='layout'){
   s.phase='play';s.turn=0;
   Object.assign(s.players[0],{played:[14,6],hand:[4,3,2]});
   Object.assign(s.players[1],{played:[13,7,3],hand:[8,9]});
   render();
  }else if(kind==='pending-enemy'||kind==='pending-own'||kind==='resolved-prompt'){
   s.phase='play';s.turn=kind==='pending-enemy'?1:0;
   Object.assign(s.players[0],{played:[14,6,5],hand:[4,3],cp:6});
   Object.assign(s.players[1],{played:[13,7,3],hand:[8,9],cp:6});
   if(kind==='resolved-prompt'){s.universalEvents=[{kind:'boomerang',side:0,target:1,rank:10}];}
   else {const actor=kind==='pending-enemy'?1:0;s.players[actor].ability='boomerang';s.universalPending={side:actor,kind:'boomerang',enemySlots:[{rank:13,slot:0},{rank:7,slot:1}],slots:null};}
   render();
  }else if(kind==='hidden'){
   s.phase='prepare';s.players[1].ability='boomerang';trace(s,'purchase',1,{ability:'boomerang',cost:6});
   render();presentAbilityUpdates(()=>render());
  }else{
   s.phase='play';s.turn=1;Object.assign(s.players[0],{played:[14,6,5],hand:[4,2]});Object.assign(s.players[1],{played:[13,7,3],hand:[8,9],ability:'boomerang'});
   s.universalPending={side:1,kind:'boomerang'};
   collectAbilityActions(s);render();
   const before=s.players.map(p=>p.life),prev=s.result;
   if(!chooseUniversal(s,1,null,0))throw Error('Fixture boomerang failed');
   finishRoundAction(before,prev);render();advanceBot();
  }
 };
 window.__abilityCrowd=(count)=>{
  s.cpEffectEvents=[{actor:1,id:'regen',state:'resolved',detail:'+2 HP RESTORED',round:s.round}];
  if(count>1){
   s.players[0].ability='warp-world';s.players[0].ghostRemaining=2;
   s.universalEvents=[{kind:'boomerang',side:1,target:0,rank:14}];
   s.reconLog=[{side:0,ownRank:2,opposingRank:9}];
   s.sabotageLog=[{actor:0,target:1,rank:8}];
   s.reactionEvents=[{kind:'reverse-hp',side:1,actor:0,amount:6}];
  }
  render();
 };
 window.__presentationCustomize=(faction,gameMode)=>{
  mode=gameMode;const p=s.players[0];p.faction=faction;
  if(faction===ALIEN){p.alienTier='invasion';p.played=[DRONE,DEMON];p.hand=[DRONE,DEMON,QUEEN]}
  if(faction==='Crystalline'){p.played=[471,481];p.hand=[470,472,483]}
  render();
 };
 window.__presentationFinish=()=>{s.phase='end';s.winner=0;rewardResult={eligible:false};matchMedals=[];fx=null;render()};
 window.__presentationMedal=()=>{
  window.__abilityFixture('layout');s.round=1;s.leader=0;s.turn=0;s.players[0].played=[14,6];s.players[1].played=[13,7,3];s.players[0].hand=[4,3,2];
  const before=s.players.map(p=>p.life);if(!play(s,0,4)||!s.result)throw Error('Medal fixture did not resolve');
  s.cpEffectEvents=[{actor:1,id:'regen',state:'resolved',detail:'+2 HP RESTORED',round:s.round}];roundMedals=['first','devastation'];fx={before,actual:before.map((v,i)=>v-s.players[i].life),after:s.players.map(p=>p.life)};render();
 };
 window.__abilityClock=()=>soloClock.seconds();
 window.__abilityState=()=>JSON.parse(JSON.stringify(s));
 `+anchor);
  return route.fulfill({contentType:'text/html',body:h});
 });
 await page.goto(base+'/accounts-v070.html');await page.waitForFunction(()=>typeof window.__abilityFixture==='function');
 const dir=resolve(process.env.VISUAL_OUTPUT||'/tmp/suits-visual',engine,'ability-feed');mkdirSync(dir,{recursive:true});
 const scene=page.locator('.ability-action-scene'),reaction=page.locator('.combat-action-scene:not(.ability-action-scene)');
 async function check(kind,pattern){
  await scene.waitFor({state:'visible'});
  assert.equal(await scene.getAttribute('data-kind'),kind);
  assert.match(await scene.innerText(),pattern);
  const r=await scene.locator('.combat-action-panel').boundingBox();
  assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=await page.evaluate(()=>innerWidth)+1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 }
 // The 1.2.34 combat-clarity UX intentionally replaced legacy full-screen
 // action scenes with inline notices. For the results release exercise the
 // existing real-UI fixture directly; the historical suite remains available.
 if(process.env.RESULTS_ONLY==='1'){
  for(const [width,height] of [[390,844],[320,568]])for(const faction of ['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'])for(const gameMode of ['career','competitive']){
   await page.setViewportSize({width,height});
   await page.evaluate(([f,m])=>{window.__abilityFixture('layout');window.__presentationCustomize(f,m);window.__abilityCrowd(6);window.__presentationFinish()},[faction,gameMode]);
   assert.equal(await page.locator('#game>.cp-status-rail,#game>.cp-status-stack,#game>.warp-banner').count(),0);
   assert.ok(await page.locator('.result-reward').isVisible());
   await page.locator('[data-result-detail=history]>summary').click();
   const recap=page.locator('.summary-log>.cp-status-recap');assert.equal(await recap.count(),1);await recap.locator('summary').click();assert.match(await recap.innerText(),/BOOMERANG|REGENERATION/i);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await page.screenshot({path:resolve(dir,'results-'+width+'-'+faction.replaceAll(' ','-')+'-'+gameMode+'.png')});
  }
  assert.deepEqual(errors,[]);console.log(engine+' actual solo post-match recap across six factions, two modes and two viewports');
 }else{
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  await page.evaluate(()=>window.__abilityFixture('duplicate-recon'));
  await page.locator('[data-action="recon-enemy:1"]').click();
  assert.equal(await page.locator('.v11-recon-zone').first().locator('.card.mark').count(),1);
  assert.ok(await page.locator('[data-action="recon-enemy:1"]').evaluate(el=>el.classList.contains('mark')));
  await page.locator('[data-action="recon-own:1"]').click();
  assert.equal(await page.locator('.v11-recon-zone').last().locator('.card.mark').count(),1);
  await page.evaluate(()=>window.__abilityFixture('hidden'));
  assert.equal(await scene.count(),0);
  assert.doesNotMatch(await page.locator('#stat-1').innerText(),/Boomerang/i);
  assert.equal(await page.locator('.cp-status-rail').count(),0);
  await page.screenshot({path:resolve(dir,'hidden-choice-'+width+'.png')});
  await page.evaluate(()=>window.__abilityFixture('regen'));
  await check('regen',/Enemy Regeneration resolved[\s\S]*\+2 HP RESTORED/);
  // A brief informational notification should dismiss without a click.
  await scene.waitFor({state:'detached'});
  assert.match(await page.locator('.cp-status-rail').innerText(),/ENEMY REGENERATION RESOLVED[\s\S]*\+2 HP RESTORED/);
  await page.screenshot({path:resolve(dir,'regen-status-'+width+'.png')});
  await page.evaluate(()=>window.__abilityFixture('warp'));
  await check('warp-world',/Enemy Warp World activated[\s\S]*6 CP[\s\S]*LOWEST TOTAL SCORE WINS/);
  const seconds=await page.evaluate(()=>window.__abilityClock());await page.waitForTimeout(1100);assert.ok(await page.evaluate(()=>window.__abilityClock())<seconds,'Informational announcement must not pause the clock');
  await page.screenshot({path:resolve(dir,'warp-world-'+width+'.png')});
  await scene.waitFor({state:'detached'});
  assert.match(await page.locator('.warp-banner').innerText(),/WARP WORLD ACTIVE/);
  await page.evaluate(()=>window.__abilityFixture('boomerang'));
  await check('boomerang',/Enemy Boomerang activated[\s\S]*Your A returned to hand[\s\S]*A different card must be deployed/);
  assert.equal(await reaction.count(),0);
  // Verify actual rendered opacity with time-based polling, independent of
  // WebKit's requestAnimationFrame scheduling.
  await page.waitForFunction(()=>{const el=document.querySelector('.ability-action-scene');return el?.dataset.phase==='showing'&&Number(getComputedStyle(el).opacity)>=.95},null,{timeout:1100,polling:50});
  assert.equal(await page.locator('#field-0 button.card').count(),2,'Removed card must already be off the field while its notification appears');
  assert.ok(await page.locator('[data-action="reaction-ghost"]').isEnabled(),'Reaction must be usable while notification is visible');
  const visual=await scene.evaluate(el=>({background:getComputedStyle(el).backgroundColor,opacity:getComputedStyle(el).opacity,panel:getComputedStyle(el.firstElementChild).backgroundImage,arena:!!document.querySelector('.arena .card')}));
  assert.equal(visual.background,'rgba(0, 0, 0, 0)','No full-screen blackout');assert.ok(Number(visual.opacity)>=.9,'Notification must actually fade into view');assert.ok(visual.arena);assert.match(visual.panel,/rgba\(/,'Translucent glass, not an opaque panel');
  await page.screenshot({path:resolve(dir,'boomerang-'+width+'.png')});
  assert.equal(await scene.locator('button').count(),0,'Informational feed has no Continue button');
  assert.equal(await scene.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  const bounds=await scene.locator('.combat-action-panel').boundingBox();
  assert.ok(bounds.height<130,'Compact action strip: '+JSON.stringify(bounds));
  await page.waitForFunction(()=>document.querySelector('.ability-action-scene')?.dataset.phase==='leaving',null,{polling:50});
  const exit=await scene.evaluate(el=>({phase:el.dataset.phase,connected:el.isConnected,opacity:Number(getComputedStyle(el).opacity)}));
  assert.equal(exit.phase,'leaving');assert.ok(exit.connected&&exit.opacity<=1);
  await scene.waitFor({state:'detached'});
  await page.locator('[data-action="reaction-ghost"]').click();
  await reaction.waitFor({state:'visible'});
  assert.match(await reaction.innerText(),/Your Ghost activated[\s\S]*\+2/);
  await reaction.waitFor({state:'detached'});
  assert.equal((await page.evaluate(()=>window.__abilityState())).players[0].ghostRemaining,3);
  assert.match(await page.locator('.cp-status-rail').innerText(),/YOUR GHOST ACTIVE[\s\S]*3 ENGAGEMENTS LEFT/);
  await page.screenshot({path:resolve(dir,'ghost-status-'+width+'.png')});
 }
 // Regression from the real iPhone playtest: multiple status and replacement
 // prompts must never compress any card. Test both short and tall displays.
 for(const [width,height] of [[390,844],[360,760],[320,650]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>window.__abilityFixture('layout'));
  const dimensions=()=>page.evaluate(()=>[...document.querySelectorAll('.arena.v11-zoned .arena-side>.cards>.card')].map(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height})));
  const initial=await dimensions();assert.ok(initial.length>=5);assert.ok(initial.every(x=>x.w>40&&x.h>50));
  await page.evaluate(()=>window.__abilityCrowd(1));
  const single=await page.locator('.cp-status-rail').boundingBox();
  await page.evaluate(()=>window.__abilityCrowd(6));
  const crowded=await dimensions();assert.equal(crowded.length,initial.length);
  assert.ok(crowded.every((x,i)=>Math.abs(x.w-initial[i].w)<=1&&Math.abs(x.h-initial[i].h)<=1),'Status strip must not resize cards: '+JSON.stringify({initial,crowded}));
  const rail=page.locator('.cp-status-rail'),multiple=await rail.boundingBox();console.log('CP status geometry '+JSON.stringify({width,height,single,multiple}));assert.ok(multiple.height<=Math.max(single.height+15,54),'Rail must remain a compact readable row: '+JSON.stringify({single,multiple}));
  assert.ok(await rail.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'No clipped status strip');
  const more=rail.locator('.cp-status-disclosure');assert.equal(await more.count(),1);
  await more.locator('summary').click();assert.equal(await more.getAttribute('open'),'');
  assert.ok(await more.locator('.cp-status-completed').isVisible());
  assert.match(await more.innerText(),/ENEMY REGENERATION RESOLVED/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.evaluate(()=>window.__abilityCrowd(6));assert.equal(await more.getAttribute('open'),'','Repaint preserves disclosure');
  await more.locator('summary').click();
  const fit=await page.locator('.arena').evaluate(el=>({scroll:el.scrollHeight,client:el.clientHeight,rect:el.getBoundingClientRect().toJSON(),cards:[...el.querySelectorAll('.arena-side>.cards>.card')].map(c=>c.getBoundingClientRect().toJSON())}));console.log('Battlefield fit '+JSON.stringify({width,height,fit}));if(height>=760)assert.ok(fit.scroll<=fit.client+4,'Normal mobile battlefield fits without scrolling: '+JSON.stringify(fit));
  const handBounds=await page.locator('.table-layout>.hand').boundingBox();assert.ok(handBounds.y+handBounds.height<=height+2,'Hand stays in viewport: '+JSON.stringify(handBounds));
  if(height>=844){const bounds=await page.locator('#game .arena').boundingBox();assert.ok(bounds.y+bounds.height<=height,'Whole arena visible');}
  for(const kind of ['pending-enemy','pending-own','resolved-prompt']){
   await page.evaluate(k=>window.__abilityFixture(k),kind);
   assert.equal(await page.locator('.arena.v11-zoned').count(),1);
   if(height>=760)assert.ok(await page.locator('.arena').evaluate(el=>el.scrollHeight<=el.clientHeight+2));
   const dock=await page.locator('.table-layout>.hand').boundingBox();assert.ok(dock.y+dock.height<=height+2,'Reaction controls stay in viewport');
   if(kind==='pending-own') {assert.equal(await page.locator('#field-1 [data-action="universal-enemy:0"]').count(),1);assert.ok(await page.locator('[data-action="universal-confirm"]').isDisabled());await page.locator('#field-1 [data-action="universal-enemy:0"]').click();assert.ok(await page.locator('[data-action="universal-confirm"]').isEnabled());await page.locator('[data-action="universal-confirm"]').click();assert.ok((await page.evaluate(()=>window.__abilityState())).universalEvents.some(x=>x.kind==='boomerang'&&x.side===0&&x.rank===13),'Real target action resolved');}
   if(kind==='pending-enemy')assert.equal(await page.locator('.hand [data-action^="play:"]').count(),0);
   if(kind==='resolved-prompt')assert.doesNotMatch(await page.locator('#game').innerText(),/Opponent may deploy a replacement/);
   await page.screenshot({path:resolve(dir,kind+'-'+width+'x'+height+'.png')});
  }
  const advice=page.locator('#stat-0 .v11-advice');assert.equal(await advice.count(),1);{const before=await page.locator('#stat-0').boundingBox();await advice.locator('summary').click();assert.ok(await advice.locator('.v11-advice-panel').isVisible());const after=await page.locator('#stat-0').boundingBox();assert.ok(Math.abs(before.height-after.height)<=1,'Advice cannot distort HUD');await advice.locator('summary').click();}
  await page.screenshot({path:resolve(dir,'stable-battlefield-'+width+'x'+height+'.png')});
  await page.evaluate(()=>window.__abilityFixture('collective-layout'));const collectiveBefore=await dimensions();await page.evaluate(()=>window.__abilityCrowd(6));const collectiveAfter=await dimensions();assert.equal(collectiveBefore.length,collectiveAfter.length);assert.ok(collectiveBefore.every((x,i)=>Math.abs(x.w-collectiveAfter[i].w)<=1&&Math.abs(x.h-collectiveAfter[i].h)<=1),'Collective extra slots retain original card dimensions');const cb=await page.locator('.table-layout>.hand').boundingBox();assert.ok(cb.y+cb.height<=height+2,'Collective hand remains visible');await page.screenshot({path:resolve(dir,'collective-fit-'+width+'x'+height+'.png')});
 }
 // Presentation-only regressions across the six faction renderers and both solo modes.
 await page.setViewportSize({width:390,height:844});
 for(const gameMode of ['career','competitive'])for(const faction of ['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline']){
  await page.evaluate(()=>window.__abilityFixture('layout'));
  await page.evaluate(([f,m])=>window.__presentationCustomize(f,m),[faction,gameMode]);
  const cards=()=>page.locator('.arena .arena-side>.cards>.card').evaluateAll(ns=>ns.map(n=>[n.offsetWidth,n.offsetHeight]));
  const before=await cards();await page.evaluate(()=>window.__abilityCrowd(6));assert.deepEqual(await cards(),before,faction+' '+gameMode+' cards unchanged');
  assert.equal(await page.locator('#game>.v1172-alert-stack').count(),0,'Replacement has one action label');
  assert.match(await page.locator('.hand h2').innerText(),/DEPLOY A DIFFERENT CARD/);
  const header=await page.locator('#game>.combat-round-line').boundingBox();
  await page.locator('.arena').evaluate(e=>{e.scrollTop=e.scrollHeight});
  assert.deepEqual(await page.locator('#game>.combat-round-line').boundingBox(),header,'Header remains anchored');
 }
 await page.evaluate(()=>window.__presentationMedal());
 assert.equal(await page.locator('.fx-score>.medal-toast .medal-chip').count(),2);
 const medal=await page.locator('.medal-toast').boundingBox(),status=await page.locator('.cp-status-rail').boundingBox();
 assert.ok(medal.y>=status.y+status.height,'Medals do not overlap CP status');
 await page.screenshot({path:resolve(dir,'medals-inline.png')});
 await page.evaluate(()=>window.__abilityFixture('layout'));await page.evaluate(()=>window.__abilityCrowd(6));await page.evaluate(()=>window.__presentationFinish());
 assert.equal(await page.locator('#game>.cp-status-rail,#game>.cp-status-stack,#game>.warp-banner').count(),0);
 assert.ok(await page.locator('.result-reward').isVisible());
 await page.locator('[data-result-detail=history]>summary').click();
 const recap=page.locator('.summary-log>.cp-status-recap');assert.equal(await recap.count(),1);await recap.locator('summary').click();assert.match(await recap.innerText(),/BOOMERANG|REGENERATION/);
 await page.screenshot({path:resolve(dir,'results-cp-recap.png')});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>window.__abilityFixture('warp'));await check('warp-world',/LOWEST TOTAL SCORE WINS/);
 assert.equal(await scene.getAttribute('data-motion'),'off');
 // An abandoned queue must never advance a new match or show a stale scene.
 await page.evaluate(()=>window.__abilityFixture('boomerang'));await check('boomerang',/Enemy Boomerang activated/);
 await scene.waitFor({state:'detached'});await page.waitForTimeout(300);
 assert.equal(await scene.count(),0);assert.equal((await page.evaluate(()=>window.__abilityState())).reactionPending.side,0);
 assert.deepEqual(errors,[]);console.log(engine+' ability announcements: 390px and 320px, Warp World first, clock paused, sequential scenes, Boomerang → Ghost, reduced motion, stale queue cancellation');
 }
}finally{await page?.context().close();await browser.close();server.close()}
