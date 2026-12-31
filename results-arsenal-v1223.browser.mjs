import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium',out=resolve(process.env.VISUAL_OUTPUT||'platform-visuals/scrolling',engine);
mkdirSync(out,{recursive:true});
const source=readFileSync('accounts-v070.html','utf8'),marker='</script></body></html>';
assert.ok(source.includes(marker));
const hook=`
(()=>{
 if(!new URL(location.href).searchParams.has('scrollFixture'))return;
 const rng=()=>.42;
 clearTimeout(timer);epoch++;basicTraining=null;soloClock.clear();fx=null;banner=false;drawing=false;lastPlayed=null;flight=false;
 // Deterministic, five-round real game engine result; never calls the production APIs.
 s=start(['Diamonds','Diamonds'],{...standardRules(),life:15,rounds:5,phasedRounds:true,abilityAccess:[[],[]],deckAbilities:[[],[]]},rng);
 for(let step=0;step<120&&s.phase!=='end';step++){
  let ok;if(s.phase==='play')ok=play(s,s.turn,s.players[s.turn].hand[0],rng);
  else if(s.phase==='resolve')ok=beginCommand(s);
  else if(s.phase==='shop')ok=next(s,rng);
  else if(s.phase==='prepare')ok=ready(s,rng);
  if(!ok)throw Error('Result fixture stalled at '+s.phase);
 }
 if(s.phase!=='end'||s.log.length!==5)throw Error('Incomplete result fixture');
 profile.nickname='Commander';profile.xp=265;profile.progression={accountXp:265,factionXp:{Diamonds:265},wins:0,sessions:1,legacyUnlocks:{},founderCpPlaytest:false,crystallineUnlocked:false};
 matchId='scrolling-fixture';matchCards=[];matchMedals=[];mode='career';home=false;
 rewardResult={eligible:true,total:50,before:215,after:265,rows:[{name:'Match completed',xp:50}]};rewardShown=true;rewardRunning=false;
 document.body.classList.add('suits-v11');delete document.body.dataset.tutorial;
 $('home').hidden=true;$('rules').hidden=true;$('game').hidden=false;$('home-back').hidden=false;
 updateProfile();render();window.suitsLaunchReady();
 window.scrollFixture={render,inline(){showHome();useInlineArsenal();setHomeDrawer('arsenal',true)}};
})();
`;
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=resolve('.','.'+decodeURIComponent(u.pathname));if(!p.startsWith(resolve('.')+'/')||!existsSync(p)||!statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(p===resolve('accounts-v070.html')&&u.searchParams.has('scrollFixture')?source.replace(marker,hook+marker):readFileSync(p))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox']}: {})});
const checked=[],failures=[];
const boxes=async (page,scroll,anchor)=>page.evaluate(({scroll,anchor})=>{const s=document.querySelector(scroll),f=document.querySelector(anchor);const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,right:r.right}};return {scroll:box(s),anchor:box(f),scrollTop:s.scrollTop,max:s.scrollHeight-s.clientHeight,overflowX:document.documentElement.scrollWidth-innerWidth,view:innerHeight}}, {scroll,anchor});
// Chromium uses genuine browser-level touch swipes. Mobile WebKit does not
// accept wheel events, so use its native PageDown/PageUp on the focusable region.
// Neither sets scrollTop to manufacture a pass.
async function scrollBy(page,selector,delta,cdp){
 const el=page.locator(selector),box=await el.boundingBox();assert.ok(box?.height>80,JSON.stringify({selector,box}));
 const x=Math.round(box.x+box.width*.52),y=Math.round(box.y+box.height*.5);
 if(cdp){
  const down=delta>0,dist=Math.max(30,Math.min(Math.abs(delta),box.height*.6)),a=Math.round(box.y+box.height*(down?.85:.15)),b=Math.round(a+(down?-dist:dist));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:a,id:1}]});
  for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(a+(b-a)*i/8),id:1}]});await page.waitForTimeout(18)}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{await el.evaluate(e=>e.focus({preventScroll:true}));await page.keyboard.press(delta>0?'PageDown':'PageUp')}
 await page.waitForTimeout(220);
}
async function bottom(page,sel,cdp){
 for(let i=0;i<24;i++){
  const p=await page.locator(sel).evaluate(e=>({y:e.scrollTop,max:e.scrollHeight-e.clientHeight}));
  if(p.max-p.y<=5)return p;
  await scrollBy(page,sel,600,cdp);
 }
 throw Error('Unable to reach bottom of '+sel+': '+JSON.stringify(await page.locator(sel).evaluate(e=>({y:e.scrollTop,h:e.scrollHeight,c:e.clientHeight}))));
}
try{
 for(const [w,h] of [[320,568],[375,667],[390,844],[430,932],[844,390]]){
  const p=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const name=w+'x'+h,errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(name,e.message)});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const cdp=engine==='chromium'?await p.context().newCDPSession(p):null;
  try{
   await p.goto(base+'/accounts-v070.html?tutorial=basics&scrollFixture=1');
   await p.waitForFunction(()=>!!window.scrollFixture,null,{timeout:15000});
   await p.evaluate(()=>document.fonts.ready);
   const results='.v1182-match-summary',dock='.v1182-result-dock',arsenal='#arsenal-scroll',header='.arsenal-header';
   assert.equal(await p.locator('.round-review').count(),5);
   assert.equal(await p.locator('.result-seat').last().locator('b').innerText(),'STRATOS');
   assert.equal(await p.locator('[data-result-detail=history]').getAttribute('open'),null);
   await p.locator('[data-result-detail=history]>summary').click();
   const compact=await boxes(p,results,dock);assert.ok(compact.overflowX<=1&&compact.anchor.bottom<=h+1,JSON.stringify({name,compact}));
   if(compact.max<=30){await p.locator('.round-review').first().locator('summary').click();}
   const start=await boxes(p,results,dock);assert.ok(start.max>30&&start.overflowX<=1&&start.anchor.bottom<=h+1&&start.scroll.bottom<=start.anchor.y+1,JSON.stringify({name,start}));
   await p.screenshot({path:out+'/'+name+'-results-top.png',animations:'disabled'});
   await scrollBy(p,results,350,cdp);
   await p.waitForFunction(s=>document.querySelector(s).scrollTop>15,results,{timeout:2500});
   const after=await boxes(p,results,dock);assert.ok(Math.abs(after.anchor.y-start.anchor.y)<=2,JSON.stringify({name,start,after}));
   // A repaint completing an XP animation must not throw users back to the top.
   await p.evaluate(()=>window.scrollFixture.render());
   const restored=await boxes(p,results,dock);assert.ok(Math.abs(restored.scrollTop-after.scrollTop)<=5,JSON.stringify({name,after,restored}));
   await bottom(p,results,cdp);
   const round5=p.locator('.round-review').last();await round5.locator('summary').click();
   assert.equal(await round5.getAttribute('open'),'');
   await bottom(p,results,cdp);
   await p.evaluate(()=>window.scrollFixture.render());assert.equal(await round5.getAttribute('open'),'');
   const resultEnd=await boxes(p,results,dock);
   assert.ok(resultEnd.max-resultEnd.scrollTop<=5&&resultEnd.anchor.bottom<=h+1,JSON.stringify({name,resultEnd}));
   await p.screenshot({path:out+'/'+name+'-results-bottom.png',animations:'disabled'});
   await p.locator('[data-result-detail=tools]>summary').click();
   await bottom(p,results,cdp);
   const resultToolEnd=await boxes(p,results,dock);
   const view=p.getByRole('button',{name:'View abilities',exact:true});assert.ok(await view.isVisible());await view.click();
   await p.locator('#ability-store[open]').waitFor({state:'visible'});
   await p.locator('.arsenal-explainer>summary').click();
   const intro=await p.locator(arsenal).innerText();
   assert.match(intro,/Earn faction XP for faction abilities and lifetime XP for universal abilities/);
   assert.match(intro,/XP is never spent/);assert.doesNotMatch(intro,/All are available from your first match/);
   assert.match(await p.locator('#store-bank').innerText(),/Diamonds mastery XP[\s\S]*265 XP[\s\S]*Fortification · 235 XP remaining/);
   const fortification=p.locator('.deck-ability-row').filter({hasText:'Fortification'});await fortification.locator('.deck-ability').click();assert.match(await fortification.locator('.deck-ability-lock').innerText(),/265 \/ 500 Diamonds XP/);
   assert.match(await fortification.locator('.deck-ability-status').innerText(),/Locked/);
   await p.locator('#store-items .deck-future>summary').click();
   const a=await boxes(p,arsenal,header);assert.ok(a.max>30&&a.overflowX<=1&&a.anchor.y>=0&&a.scroll.bottom<=h+1&&a.scroll.y>=a.anchor.bottom-1,JSON.stringify({name,a}));
   await p.screenshot({path:out+'/'+name+'-arsenal-top.png',animations:'disabled'});
   await scrollBy(p,arsenal,350,cdp);
   await p.waitForFunction(s=>document.querySelector(s).scrollTop>15,arsenal,{timeout:2500});
   await bottom(p,arsenal,cdp);
   const ae=await boxes(p,arsenal,header);assert.ok(Math.abs(a.anchor.y-ae.anchor.y)<=2&&ae.max-ae.scrollTop<=5&&ae.anchor.bottom<=h+1,JSON.stringify({name,a,ae}));
   await p.screenshot({path:out+'/'+name+'-arsenal-bottom.png',animations:'disabled'});
   await p.getByRole('button',{name:'Close',exact:true}).click();await p.locator('#ability-store[open]').waitFor({state:'hidden'});
   const resultReturn=await boxes(p,results,dock);assert.ok(Math.abs(resultReturn.scrollTop-resultToolEnd.scrollTop)<=8,JSON.stringify({name,resultReturn,resultEnd}));
   await view.click();const reopen=await boxes(p,arsenal,header);assert.ok(reopen.scrollTop<=2,JSON.stringify({name,reopen}));
   await p.locator('#store-faction').selectOption('Verd');assert.match(await p.locator('#store-bank').innerText(),/Verd mastery XP[\s\S]*0 XP/);assert.ok(await p.locator('.deck-ability-row').filter({hasText:'Apex Evolution'}).count());
   await p.locator('#store-items').getByRole('button',{name:'Passives',exact:true}).click();assert.equal(await p.locator('.arsenal-passive-section details').getAttribute('open'),'');
   await p.getByRole('button',{name:'Close',exact:true}).click();
   await p.evaluate(()=>window.scrollFixture.inline());
   await p.locator('#arsenal-slot #ability-store[open]').waitFor({state:'attached'});
   assert.equal(await p.locator('#arsenal-scroll').evaluate(e=>getComputedStyle(e).overflowY),'visible');
   assert.deepEqual(errors,[]);
   checked.push({viewport:name,results:start.max,arsenal:a.max,input:cdp?'touch swipe':'native keyboard scroll',fiveRounds:true,scrollPreserved:true});
   console.log(engine,name,'passed result scroll, pinned navigation, render preservation, Arsenal wording, locks, full scroll, close/reopen and home inline');
  }catch(e){failures.push({name,error:String(e),errors});console.error(name,e);await p.screenshot({path:out+'/'+name+'-failure.png',animations:'disabled'}).catch(()=>{})}
  await p.close();
 }
 writeFileSync(out+'/report.json',JSON.stringify({checked,failures},null,2));assert.deepEqual(failures,[]);
}finally{await browser.close();server.close()}
