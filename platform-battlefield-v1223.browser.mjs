import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium',output=resolve(process.env.VISUAL_OUTPUT||'platform-visuals',engine);
mkdirSync(output,{recursive:true});
const source=readFileSync('accounts-v070.html','utf8'),marker='</script></body></html>';assert.ok(source.includes(marker));
// Isolated, deterministic match state injected into the REAL application module.
// Render, deploy, resolve, inspector, animations and rules remain production code.
const hook=`
(()=>{
 if(!new URL(location.href).searchParams.has('platformFixture'))return;
 const ids=['retreat','shield','recall','ghost','reverse'];
 clearTimeout(timer);epoch++;basicTraining=null;soloClock.clear();fx=null;banner=false;drawing=false;lastPlayed=null;shopChoice=null;flight=false;
 s=start(['Diamonds','Verd'],{...standardRules(),life:15,rounds:5,universal:true,combatReactions:true,abilityAccess:[ids,[]],deckAbilities:[ids,[]]},()=>.42);
 s.round=3;s.phase='play';s.turn=0;s.leader=0;const [a,b]=s.players;
 Object.assign(a,{played:[13,9],hand:[14,11,4],life:11,cp:8,discard:[2,3,5,6,7,8],deck:[10,12]});
 Object.assign(b,{played:[12,8],hand:[14,10,11],life:10,cp:5,discard:[2,3,4,5,6,7],deck:[9,13]});
 if(new URL(location.href).searchParams.has('recallFixture')){s.cfg.recallDeployment=true;a.played=[13];a.hand=[14,11,4,8];b.played=[12];b.hand=[14,10,11,7];window.freezeRecall=()=>clearTimeout(timer);window.recallOpponent=()=>{clearTimeout(timer);roundPlay(1,b.hand[0]);render();clearTimeout(timer)};
  const params=new URL(location.href).searchParams,natural=params.has('realTiming');mode=params.get('soloMode')||'career';window.recallProbes=[];
  const originalAdvance=advanceBot;advanceBot=()=>{const set=window.setTimeout,delays=[];window.setTimeout=(fn,delay,...args)=>{delays.push(delay);return set.call(window,fn,delay,...args)};try{originalAdvance()}finally{window.setTimeout=set;}
   const available=!!recallDeploymentView(s,0),button=$('game').querySelector('.recall-deployment-card');window.recallProbes.push({available,delays,button:!!button,animation:button?getComputedStyle(button).animationName:null,enabled:button?!button.disabled:null,turn:s.turn});
   if(available&&!natural)clearTimeout(timer);
  };}
 s.log=[{round:1,scores:[27,22],damage:[0,5],life:[15,10]},{round:2,scores:[22,26],damage:[4,0],life:[11,10]}];
 matchId='platform-match-fixture';beginTrace(s,'test');matchCards=[];profile.nickname='Commander';home=false;
 document.body.classList.add('suits-v11');delete document.body.dataset.tutorial;document.body.dataset.screen='combat';
 $('home').hidden=true;$('rules').hidden=true;$('game').hidden=false;$('home-back').hidden=false;
 render();window.suitsLaunchReady();window.platformFixtureReady=true;
 window.platformState=()=>({round:s.round,played:s.players[0].played.length,hand:s.players[0].hand.length,result:s.result?.scores??null,turn:s.turn,phase:s.phase});
})();
`;
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=resolve('.','.'+decodeURIComponent(u.pathname));if(!p.startsWith(resolve('.')+'/')||!existsSync(p)||!statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(p===resolve('accounts-v070.html')&&u.searchParams.has('platformFixture')?source.replace(marker,hook+marker):readFileSync(p))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}: {})});
const reports=[],failures=[];
try{
 for(const [kind,width,height,touch] of [['compact',390,844,true],['tablet',768,1024,true],['tablet-landscape',1024,768,true],['desktop',1600,900,false],['handheld',1280,800,true]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(kind,e.message)});
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  if(kind==='handheld')await page.addInitScript(()=>{window.fakeButtons=Array(17).fill(false);Object.defineProperty(navigator,'getGamepads',{value:()=>[{connected:true,buttons:window.fakeButtons.map(pressed=>({pressed,value:+pressed})),axes:[0,0,0,0]}]})});
  try{
   await page.goto(base+'/accounts-v070.html?tutorial=basics&platformFixture=1');
   await page.waitForFunction(()=>window.platformFixtureReady===true,null,{timeout:15000});
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#game img')].map(i=>i.decode()))});
   await page.waitForTimeout(200);
   await page.screenshot({path:output+'/'+kind+'.png',animations:'disabled'});
   const d=await page.evaluate(()=>{const r=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,bottom:b.bottom}};
    return {kind:document.body.dataset.suitsLayout,arena:r(document.querySelector('.arena')),board:[...document.querySelectorAll('.arena .cards>.card')].map(r),hand:[...document.querySelectorAll('.hand .cards>.card')].map(r),panels:[...document.querySelectorAll('.platform-board>aside')].map(r),controller:r(document.querySelector('.platform-controller')),font:document.fonts.check('16px "Suits Stencil"'),overflow:document.documentElement.scrollWidth>innerWidth+1,gameHeight:document.querySelector('#game').getBoundingClientRect().height};});
   reports.push({kind,width,height,...d});
   assert.equal(d.kind,kind==='tablet-landscape'?'tablet':kind);assert.equal(d.board.length,6);assert.equal(d.hand.length,3);assert.equal(d.font,true);assert.equal(d.overflow,false);
   assert.ok([...d.board,...d.hand].every(x=>x.w>=30&&x.h>=42&&x.x>=-1&&x.y>=0&&x.x+x.w<=width+1&&x.bottom<=height+1),JSON.stringify(d));
   assert.ok(d.board.every(x=>x.y>=d.arena.y-1&&x.bottom<=d.arena.bottom+1),JSON.stringify(d));
   if(kind!=='compact'){assert.ok(await page.locator('.platform-arsenal').isVisible());assert.match(await page.locator('.platform-arsenal').innerText(),/Tactical Retreat/);assert.match(await page.locator('.platform-history').innerText(),/27 — 22/)}
   if(kind==='tablet'){
    const before=await page.evaluate(()=>window.platformState());await page.setViewportSize({width:1024,height:768});
    await page.waitForFunction(()=>document.body.dataset.suitsOrientation==='landscape');assert.deepEqual(await page.evaluate(()=>window.platformState()),before);
    await page.setViewportSize({width,height});await page.waitForFunction(()=>document.body.dataset.suitsOrientation==='portrait');
   }
   if(kind==='handheld'){assert.ok(d.controller.h>0&&d.controller.bottom<=height&&d.hand.every(x=>x.bottom<=d.controller.y+1),JSON.stringify(d));await page.bringToFront();await page.locator('.hand button[data-action^="play:"]:enabled').first().focus();
    await page.keyboard.press('ArrowRight');await page.locator('.platform-controller-focus').first().waitFor({state:'visible',timeout:2500});
    // Actual standard gamepad rising edge through the live polling path.
    const pulse=async button=>{await page.evaluate(b=>{window.fakeButtons[b]=true},button);await page.waitForTimeout(250);await page.evaluate(b=>{window.fakeButtons[b]=false},button);await page.waitForTimeout(120)};
    await pulse(12);await page.locator('.arena .platform-controller-focus[data-inspect-key]').waitFor({state:'visible',timeout:2500});
    await pulse(4);await page.locator('dialog.card-inspector[open]').waitFor({state:'visible',timeout:2500});
    await pulse(1);await page.locator('dialog.card-inspector[open]').waitFor({state:'hidden',timeout:2500}).catch(async e=>{console.error('Controller modal diagnostics',await page.evaluate(()=>({focused:document.hasFocus(),hidden:document.hidden,active:document.activeElement?.outerHTML?.slice(0,180),dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.className),layout:document.body.dataset.suitsLayout,root:document.querySelector('#game')?.className,pad:navigator.getGamepads()[0]?.buttons[1]})));throw e});
    await pulse(13);await page.locator('.hand .platform-controller-focus[data-action^="play:"]').waitFor({state:'visible',timeout:2500});
    await pulse(0);}
   else await page.locator('.hand button[data-action^="play:"]:enabled').first().click();
   await page.waitForFunction(()=>window.platformState().played===3||window.platformState().result!==null,null,{timeout:5000});
   assert.deepEqual(errors,[]);
   await page.screenshot({path:output+'/'+kind+'-played.png',animations:'disabled'});
   if(['compact','tablet','tablet-landscape'].includes(kind)){
    await page.goto(base+'/accounts-v070.html?tutorial=basics&platformFixture=1&recallFixture=1');
    await page.waitForFunction(()=>window.platformFixtureReady===true);
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#game img')].map(i=>i.decode().catch(()=>{})))});
    const row=page.locator('.panel.hand .cards').last(),card=row.locator('button[data-action="play:11"]'),before=await card.boundingBox();
    await card.click();const recall=row.locator('.recall-deployment-card');await recall.waitFor({state:'visible',timeout:5000});await page.evaluate(()=>window.freezeRecall());
    assert.equal(await recall.evaluate(n=>Array.from(n.parentNode.children).indexOf(n)),1);assert.equal(await row.locator('.card').count(),4);
    const box=await recall.boundingBox();assert.ok(Math.abs(box.width-before.width)<3&&Math.abs(box.height-before.height)<3,JSON.stringify({box,before}));
    await page.screenshot({path:output+'/'+kind+'-recall-available.png',animations:'disabled'});
    if(kind==='compact'){
     await page.emulateMedia({reducedMotion:'no-preference'});
     await page.evaluate(()=>{window.recallAnimationSeen=false;new MutationObserver(records=>{for(const rec of records)for(const n of rec.addedNodes)if(n.nodeType===1&&n.classList.contains('recall-flight'))window.recallAnimationSeen=true}).observe(document.body,{childList:true})});
    }
    await recall.click();await card.waitFor({state:'visible',timeout:5000});assert.equal(await row.locator('.recall-deployment-card').count(),0);assert.equal(await card.evaluate(n=>Array.from(n.parentNode.children).indexOf(n)),1);
    assert.equal(await page.evaluate(()=>window.platformState().played),1);
    if(kind==='compact'){assert.equal(await page.evaluate(()=>window.recallAnimationSeen),true);await page.emulateMedia({reducedMotion:'reduce'});}
    await page.screenshot({path:output+'/'+kind+'-recall-returned.png',animations:'disabled'});
    await card.click();await recall.waitFor({state:'visible',timeout:5000});await page.evaluate(()=>{window.freezeRecall();window.recallOpponent()});assert.equal(await recall.count(),0);
    assert.deepEqual(errors,[]);
    if(kind==='compact'){
     // Do not freeze the AI: assert the actual scheduled response in both modes.
     await page.emulateMedia({reducedMotion:'no-preference'});
     for(const soloMode of ['career','competitive']){
      await page.goto(base+'/accounts-v070.html?tutorial=basics&platformFixture=1&recallFixture=1&realTiming=1&soloMode='+soloMode);
      await page.waitForFunction(()=>window.platformFixtureReady===true);
      await page.evaluate(()=>document.querySelector('.panel.hand [data-action="play:11"]').click());
      await page.waitForFunction(()=>window.recallProbes.some(x=>x.available),null,{timeout:5000});
      const probe=await page.evaluate(()=>window.recallProbes.find(x=>x.available));
      assert.deepEqual(probe.delays,[400],soloMode+' added a recall-specific delay');
      assert.equal(probe.button,true);assert.equal(probe.enabled,true);assert.equal(probe.animation,'recall-slot-in');
      await page.waitForFunction(()=>window.platformState().turn===0&&window.recallProbes.some(x=>x.available)&&!document.querySelector('.recall-deployment-card'),null,{timeout:5000});
      assert.equal(await page.locator('.recall-deployment-card').count(),0);
      assert.deepEqual(errors,[]);
     }
     await page.emulateMedia({reducedMotion:'reduce'});
    }
   }

  }catch(e){failures.push({kind,error:String(e),errors});await page.screenshot({path:output+'/'+kind+'-failure.png',animations:'disabled'}).catch(()=>{});console.error(kind,e)}
  await page.close();
 }
 writeFileSync(output+'/report.json',JSON.stringify({reports,failures},null,2));assert.deepEqual(failures,[]);
}finally{await browser.close();server.close()}
