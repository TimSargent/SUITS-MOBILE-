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
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=route.request().url();if(!url.startsWith(base))return route.abort();
  if(new URL(url).pathname!='/accounts-v070.html')return route.continue();
  let h=readFileSync('accounts-v070.html','utf8');
  // Real page, engine, card renderer, and click handler; no live network or account writes.
  h=h.replace('void resumeSession();','/* fixture: no live session */');
  const anchor='</script></body></html>';assert.ok(h.includes(anchor));
  h=h.replace(anchor,`
 window.__reactionTest=(cp=6,removed=14)=>{
  cancelAbilityAction?.();cancelReactionAction?.();cancelReactionAction=null;clearTimeout(timer);epoch++;home=false;mode='career';fx=null;banner=false;flight=false;drawing=false;confirming=false;rewardRunning=false;reverseSlot=null;soloClock.clear();lastScreen=null;
  document.documentElement.classList.remove('suits-booting');document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  $('home').hidden=true;$('game').hidden=false;$('game').inert=false;$('session-status').hidden=true;
  s=start(['Diamonds','Boffin'],{...standardRules(),life:100,universal:true,combatReactions:true,deckAbilities:[['ghost','reverse'],null]},()=>.3);
  s.round=1;s.leader=1;s.turn=1;s.phase='play';Object.assign(s.players[0],{cp,played:[removed,6,5],hand:[4,3],discard:[],deck:[]});Object.assign(s.players[1],{played:[13,7,2],hand:[8,9],discard:[],deck:[],ability:'boomerang'});
  s.universalPending={side:1,kind:'boomerang'};chooseUniversal(s,1,null,0);collectAbilityActions(s);render();
 };
 window.__reactionState=()=>JSON.parse(JSON.stringify(s));
 `+anchor);
  return route.fulfill({contentType:'text/html',body:h});
 });
 await page.goto(base+'/accounts-v070.html');
 await page.waitForFunction(()=>typeof window.__reactionTest==='function');
 const dir=resolve(process.env.VISUAL_OUTPUT||'visual-results',engine,'reactions');mkdirSync(dir,{recursive:true});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  await page.evaluate(()=>window.__reactionTest());
  await page.locator('.reaction-picker').waitFor({state:'visible'});
  assert.equal(await page.locator('[data-action="reaction-hp"]').innerText(),'Deal 6 direct HP damage at resolution');
  assert.equal(await page.locator('[data-action="reaction-ghost"]').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.screenshot({path:resolve(dir,'reaction-'+width+'.png'),animations:'disabled'});
  await page.locator('[data-action="reaction-target:0"]').click();
  assert.match(await page.locator('[data-action="reaction-card"]').innerText(),/10 → 0/);
  await page.locator('[data-action="reaction-card"]').click();
  const state=await page.evaluate(()=>window.__reactionState());assert.equal(state.players[0].cp,2);assert.deepEqual(state.players[1].played,[7,2]);assert.equal(state.reactionPending,undefined);
  await page.locator('.combat-action-scene').waitFor({state:'detached'});
  await page.evaluate(()=>window.__reactionTest(3));assert.equal(await page.locator('[data-action="reaction-hp"]').count(),0);
  await page.locator('[data-action="reaction-ghost"]').click();
  assert.equal(await page.evaluate(()=>window.__reactionState().players[0].ghostRemaining),3);
  await page.locator('.combat-action-scene').waitFor({state:'detached'});
  await page.evaluate(()=>window.__reactionTest());
  await page.locator('[data-action="reaction-pass"]').click();assert.equal(await page.evaluate(()=>window.__reactionState().players[0].cp),6);
 }
 assert.deepEqual(errors,[]);console.log(engine+' reaction UI: 390px / 320px, target/confirm, affordability, Ghost, pass verified');
}finally{await browser.close();server.close()}
