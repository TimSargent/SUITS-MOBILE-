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
 page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference',...(engine==='chromium'?{recordVideo:{dir:resolve(process.env.VISUAL_OUTPUT||'visual-results','video'),size:{width:390,height:844}}}:{})});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Fixture page error:',e.message)});
 await page.route('**/*',async route=>{
  const url=route.request().url();if(!url.startsWith(base))return route.abort();
  if(new URL(url).pathname!='/accounts-v070.html')return route.continue();
  let h=readFileSync('accounts-v070.html','utf8');
  // Real page, engine, card renderer, and click handler; no live network or account writes.
  h=h.replace('void resumeSession();','/* fixture: no live session */');
  const anchor='</script></body></html>';assert.ok(h.includes(anchor));
  h=h.replace(anchor,`
 window.__reactionTest=(cp=6,removed=14,enemy=false,partial=false,resolveNow=false)=>{
  cancelAbilityAction?.();cancelReactionAction?.();cancelReactionAction=null;clearTimeout(timer);epoch++;home=false;mode='career';fx=null;banner=false;flight=false;drawing=false;confirming=false;rewardRunning=false;reverseSlot=null;soloClock.clear();lastScreen=null;
  document.documentElement.classList.remove('suits-booting');document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  $('home').hidden=true;$('game').hidden=false;$('game').inert=false;$('session-status').hidden=true;
  s=start(['Diamonds','Boffin'],{...standardRules(),life:100,universal:true,combatReactions:true,deckAbilities:[['ghost','reverse'],null]},()=>.3);
  s.round=1;s.leader=1;s.turn=1;s.phase='play';Object.assign(s.players[0],{cp,played:[removed,6,5],hand:[4,3],discard:[],deck:[]});Object.assign(s.players[1],{played:[13,7,2],hand:[8,9],discard:[],deck:[],ability:'boomerang'});
  if(enemy){s.players.reverse();s.cfg.deckAbilities=[null,['ghost','reverse']];s.players[1].cp=5;s.players[0].played=[8,7,2];s.players[1].played=[8,6,5];s.players[1].ability=null;s.players[0].ability='boomerang';s.universalPending={side:0,kind:'boomerang'};chooseUniversal(s,0,null,0);collectAbilityActions(s);render();advanceBot();}
  else {if(partial)s.players[1].played=[13,7,2];if(resolveNow){s.round=1;s.players[1].ability='advanced';s.sabotagePending={actor:1,target:0};s.turn=0;chooseSabotageDiscard(s,0,0);}else{s.universalPending={side:1,kind:'boomerang'};chooseUniversal(s,1,null,0);}collectAbilityActions(s);render();}
 
 };
 window.__reactionState=()=>JSON.parse(JSON.stringify(s));
 `+anchor);
  return route.fulfill({contentType:'text/html',body:h});
 });
 await page.goto(base+'/accounts-v070.html');
 await page.waitForFunction(()=>typeof window.__reactionTest==='function');
 const dir=resolve(process.env.VISUAL_OUTPUT||'visual-results',engine,'combat-action');mkdirSync(dir,{recursive:true});
 const scene=page.locator('.combat-action-scene');
 async function check(kind,expected){
  await scene.waitFor({state:'visible'});
  assert.equal(await scene.getAttribute('data-kind'),kind);
  assert.match(await scene.innerText(),expected);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  const rect=await scene.locator('.combat-action-panel').boundingBox();
  assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=await page.evaluate(()=>innerWidth)+1);assert.ok(rect.height<145,'Reaction notification must be compact: '+JSON.stringify(rect));
 }
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  await page.evaluate(()=>window.__reactionTest());
  const dock=page.locator('.combat-reaction-ready');
  assert.match(await dock.innerText(),/REVERSE AVAILABLE[\s\S]*6 CP available/);
  assert.equal(await dock.getAttribute('data-motion'),'on');
  const cp=page.locator('#stat-0 .cp-value');
  assert.ok(parseFloat(await cp.evaluate(el=>getComputedStyle(el).fontSize))>=22);
  assert.equal(await cp.evaluate(el=>getComputedStyle(el).color),'rgb(232, 73, 85)');
  await page.waitForTimeout(1150);
  await page.screenshot({path:resolve(dir,'reaction-ready-'+width+'.png')});
  await page.locator('[data-action="reaction-target:0"]').click();
  await page.locator('[data-action="reaction-card"]').click();
  await check('reverse-card',/10 → 0[\s\S]*Removed · no replacement[\s\S]*6 → 2/);
  assert.equal(await page.locator('#cp-value-0').innerText(),'2','Reverse debit must display before the action fades');
  assert.equal(await dock.count(),0,'Reaction dock disappears immediately on activation');
  let state=await page.evaluate(()=>window.__reactionState());assert.equal(state.players[0].cp,2);assert.deepEqual(state.players[1].played,[7,2]);
  await page.waitForTimeout(700);
  await page.screenshot({path:resolve(dir,'reverse-card-'+width+'.png')});
  assert.equal(await scene.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  await scene.waitFor({state:'detached'});
  await page.evaluate(()=>window.__reactionTest(3));
  await page.locator('[data-action="reaction-ghost"]').click();
  await check('ghost',/\+2[\s\S]*This engagement \+ next two[\s\S]*3 → 1/);
  assert.equal(await page.locator('#cp-value-0').innerText(),'1','Ghost debit must display before the action fades');
  assert.equal(await dock.count(),0,'Ghost does not block the next legal deployment');
  assert.equal(await page.evaluate(()=>window.__reactionState().players[0].ghostRemaining),3);
  await page.waitForTimeout(350);
  await page.screenshot({path:resolve(dir,'ghost-'+width+'.png')});
  await scene.waitFor({state:'detached'});
  await page.evaluate(()=>window.__reactionTest(6,14,false,false,true));
  await page.locator('[data-action="reaction-hp"]').click();
  await check('reverse-hp',/(Your|Enemy) HP · (?:up to|actual)[\s\S]*−6[\s\S]*(?:Up to 6 direct damage at resolution|6 HP applied of 6 potential)/);
  assert.equal(await page.locator('#cp-value-0').innerText(),String((await page.evaluate(()=>window.__reactionState())).players[0].cp),'CP HUD reflects settled authoritative balance');
  assert.equal(await page.locator('#engagement-dialog').evaluate(x=>x.open),false);
  await page.waitForTimeout(350);
  await page.screenshot({path:resolve(dir,'reverse-hp-'+width+'.png')});
  await scene.waitFor({state:'detached'});
  await page.locator('#engagement-dialog').waitFor({state:'visible'});
  await page.evaluate(()=>window.__reactionTest(6,14,true));
  await check('reverse-card',/Enemy Reverse activated[\s\S]*Your 8[\s\S]*8 → 0[\s\S]*5 → 1/);
  assert.equal(await scene.getAttribute('data-side'),'1');
  const settledState=await page.evaluate(()=>window.__reactionState());
  assert.equal(await page.locator('#cp-value-1').innerText(),String(settledState.players[1].cp),'Enemy CP HUD includes the authoritative balance after any round-end income');
  assert.equal(await page.locator('#cp-value-0').innerText(),String(settledState.players[0].cp),'Your CP HUD stays tied to your own balance');
  await page.waitForTimeout(350);
  await page.screenshot({path:resolve(dir,'enemy-reverse-'+width+'.png')});
  await scene.waitFor({state:'detached'});
  await page.evaluate(()=>window.__reactionTest());
  await page.locator('[data-action="reaction-pass"]').click();
  assert.equal(await scene.count(),0);assert.equal(await page.evaluate(()=>window.__reactionState().players[0].cp),6);
  assert.equal(await page.locator('#cp-value-0').innerText(),'6','Passing does not spend CP');
 }
 // Replacing the match during a scene cancels its delayed continuation.
 await page.evaluate(()=>window.__reactionTest());
 await page.locator('[data-action="reaction-ghost"]').click();
 await check('ghost',/Your Ghost activated/);
 await page.evaluate(()=>window.__reactionTest());
 assert.equal(await scene.count(),0);
 await page.waitForTimeout(1550);
 assert.ok((await page.evaluate(()=>window.__reactionState())).reactionPending);
 assert.equal(await page.locator('#engagement-dialog').evaluate(x=>x.open),false);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>window.__reactionTest(6,4));
 await page.locator('[data-action="reaction-target:0"]').click();
 await page.locator('[data-action="reaction-card"]').click();
 await check('reverse-card',/10 → 6[\s\S]*Combat value reduced/);
 assert.equal(await page.locator('#cp-value-0').innerText(),'2','Reduced motion uses the same immediate debit');
 assert.equal(await scene.getAttribute('data-motion'),'off');assert.equal(await scene.getAttribute('data-removed'),'false');
 await scene.waitFor({state:'detached'});
 assert.deepEqual(errors,[]);console.log(engine+' combat actions: 390px / 320px, player/AI, removal/partial/HP/Ghost, pass, reduced motion and debrief ordering verified');
}finally{await page?.context().close();await browser.close();server.close()}
