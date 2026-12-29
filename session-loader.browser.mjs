import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const source=readFileSync('accounts-v070.html','utf8');
const head=source.slice(source.indexOf('<head>')+6,source.indexOf('</head>')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const launch=source.match(/<div id="suits-launch">[\s\S]*?<\/noscript><\/div>/)[0];
const showcase=source.match(/<script id="suits-session-showcase-script">[\s\S]*?<\/script>/)[0];
const boot=source.match(/<script>\(function\(\)\{const root=document.documentElement[\s\S]*?<\/script>/)[0];
const session=source.match(/<div class="session-status" id="session-status" hidden>[\s\S]*?<button type="button" id="session-retry" hidden>Retry connection<\/button><\/div>/)[0];
const resume=source.slice(source.indexOf('async function resumeSession(){'),source.indexOf('void resumeSession();',source.indexOf('async function resumeSession(){')));
assert.ok(resume.includes('await finishVerified(u)'));
const harness=`const $=id=>document.getElementById(id);let recoverySession=false,profile={nickname:'Test'},input={value:''},status=$('onboard-status');let mode=m=>document.body.dataset.mode=m,openOnboarding=()=>$('onboarding').showModal();let result='pending',settle,pendingCallback=null,lastEmailRequest={address:'',at:0},emailWaitStorage=null;const recoveryPending=()=>false;const syncCloud={user:()=>new Promise(r=>settle=r),acceptRecovery:async()=>{}},finishVerified=async()=>{$('home').dataset.accountView='ready';$('home').inert=false};${resume}
window.startRestore=()=>resumeSession();window.complete=(state)=>{if(state==='network'||state==='expired'){syncCloud.user=async()=>{throw Object.assign(new Error('mock'),{status:state==='expired'?401:503})};return resumeSession()}settle(state==='success'?{email_confirmed_at:true}:null);};window.prepareRetry=()=>{syncCloud.user=async()=>({email_confirmed_at:true})};`;
const server=createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><html lang="en" class="suits-stencil suits-booting"><head>'+head+'</head><body class="suits-v11" data-screen="home">'+launch+showcase+boot+'<main id="pull-surface"><div class="row"><h1>SUITS</h1></div>'+session+'<div id="home" data-account-view="pending"><button id="play">Play</button></div></main><dialog id="onboarding"><div id="onboard-status"></div>Sign in</dialog><script>'+harness+'</script></body></html>')}
 const path=resolve('.','.'+decodeURIComponent(pathname));if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'.css':'text/css','.ttf':'font/ttf','.webp':'image/webp'})[extname(path)]||'application/octet-stream');res.end(readFileSync(path));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 const {chromium,webkit}=await import('playwright');const engine=process.env.VISUAL_ENGINE==='webkit'?webkit:chromium;
 browser=await engine.launch({headless:true,...(engine===chromium?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
 const base='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 await page.addInitScript(()=>{Math.random=()=>.1}); // Queen of Diamonds, deterministic visual capture
 await page.goto(base);await page.evaluate(()=>document.fonts.ready);
 assert.ok(await page.locator('#suits-launch').isVisible());
 await page.evaluate(()=>{startRestore();suitsLaunchReady()});
 assert.equal(await page.locator('#session-message').innerText(),'Restoring session…');
 await page.locator('#suits-session-showcase').waitFor({state:'visible'});
 assert.equal(await page.locator('.suits-showcase-card').getAttribute('data-faction'),'Diamonds');
 assert.equal(await page.locator('.suits-showcase-rank.top').innerText(),'Q');
 assert.equal(await page.locator('.suits-showcase-tagline').innerText(),'Pulled a foil yet? Keep going!');
 assert.ok(await page.locator('.suits-showcase-tagline').isVisible());
 assert.equal(await page.locator('.suits-showcase-card [data-collector-id]').count(),0);
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[844,390]]){
  await page.setViewportSize({width,height});
  const layout=await page.evaluate(()=>{const e=document.querySelector('#session-status'),r=e.getBoundingClientRect(),s=getComputedStyle(e),word=e.querySelector('.suits-loader-wordmark'),w=word.getBoundingClientRect(),p=e.querySelector('svg').getBoundingClientRect();return {fixed:s.position==='fixed',border:s.borderTopWidth,full:r.x===0&&r.y===0&&Math.abs(r.width-innerWidth)<1&&Math.abs(r.height-innerHeight)<1,center:Math.abs(w.left+w.width/2-innerWidth/2)<2,wordTop:w.top,all:w.top>=0&&p.bottom<=innerHeight&&e.scrollHeight<=innerHeight+1,officialFont:getComputedStyle(word).fontFamily.includes('Suits Stencil')&&document.fonts.check('42px "Suits Stencil"')}});
  assert.ok(layout.fixed&&layout.full&&layout.center&&layout.all&&layout.border==='0px'&&layout.officialFont,JSON.stringify({width,height,layout}));
  if(width===390&&height===844)assert.ok(layout.wordTop<100,JSON.stringify({width,height,layout}));
 }
 // Seek the production SVG at each hold and transition point. Verify different
 // outlines, real interpolation, matching color, and the seamless loop.
 const frames=await page.evaluate(()=>{const svg=document.querySelector('#session-status svg'),path=svg.querySelector('.suits-loader-moving');svg.pauseAnimations();return [0,.85,1.2,2.4,3.55,4.59].map(t=>{svg.setCurrentTime(t);return {fill:getComputedStyle(path).fill,length:path.getTotalLength(),bounds:[...Array(4)].map((_,i)=>path.getPointAtLength(path.getTotalLength()*i/4).x)}})});
 assert.equal(frames[0].fill,'rgb(80, 185, 245)');
 assert.equal(frames[2].fill,'rgb(226, 185, 94)');
 assert.equal(frames[3].fill,'rgb(107, 219, 104)');
 assert.equal(frames[4].fill,'rgb(232, 73, 85)');
 assert.notDeepEqual(frames[0].bounds,frames[1].bounds);
 assert.notDeepEqual(frames[1].bounds,frames[2].bounds);
 assert.ok(Math.abs(frames[0].length-frames[5].length)<1);
 if(process.env.VISUAL_OUTPUT){await page.setViewportSize({width:390,height:844});for(const [i,t] of [0,1.2,2.4,3.55].entries()){await page.evaluate(t=>document.querySelector('#session-status svg').setCurrentTime(t),t);await page.screenshot({path:process.env.VISUAL_OUTPUT+'-'+i+'.png'})}}
 // Real, synchronized perspective and foil animation, no invented serials.
 const tilts=await page.evaluate(()=>{const card=document.querySelector('.suits-showcase-card');const animations=card.getAnimations({subtree:true});const tilt=animations.find(a=>a.animationName==='suits-showcase-tilt');if(!tilt)throw Error('Missing 3D tilt');return [0,2000,4000,6000].map(t=>{animations.forEach(a=>{a.pause();a.currentTime=t});return getComputedStyle(card).transform})});
 assert.notEqual(tilts[0],tilts[1]);assert.notEqual(tilts[1],tilts[3]);
 if(process.env.VISUAL_OUTPUT){await page.setViewportSize({width:390,height:844});for(const [i,t] of [0,2000,6000].entries()){await page.evaluate(t=>document.querySelector('.suits-showcase-card').getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=t}),t);await page.screenshot({path:process.env.VISUAL_OUTPUT+'-foil-'+i+'.png'})}}
 await page.evaluate(()=>{Math.random=()=>.35});
 await page.emulateMedia({reducedMotion:'reduce'});assert.ok(await page.locator('#session-status .suits-loader-static').isVisible());assert.ok(!await page.locator('#session-status .suits-loader-moving').isVisible());
 await page.locator('#suits-session-showcase').waitFor({state:'visible'});
 assert.equal(await page.locator('.suits-showcase-card').getAttribute('data-faction'),'Diamonds'); // same screen retains its card
 await page.evaluate(()=>complete('success'));await page.locator('#session-status').waitFor({state:'hidden'});assert.ok(await page.locator('#play').isVisible());assert.equal(await page.locator('.suits-showcase-card').count(),0);
 // Reopen the restoration screen without reloading the page. Fresh samples
 // must use the appropriate faction and rank artwork rather than the old pick.
 for(const [draw,faction,asset] of [[.35,'Boffin','boffin-collector-v1190/12-foil.webp'],[.72,'Verd','verd-collector-v1191/14-foil.webp'],[.77,'Crystalline','crystalline-first-edition-v1191/7-foil.webp'],[.83,'Crystalline','crystalline-first-edition-v1191/8-foil.webp'],[.9,'Crystalline','crystalline-first-edition-v1191/10-foil.webp'],[.98,'Crystalline','crystalline-first-edition-v1191/12-foil.webp'],[.02,'Diamonds','diamonds-collector-v1165/11.webp']]){
  await page.evaluate(draw=>{Math.random=()=>draw;startRestore()},draw);
  await page.locator('#suits-session-showcase').waitFor({state:'visible'});
  assert.equal(await page.locator('.suits-showcase-card').getAttribute('data-faction'),faction);
  assert.ok((await page.locator('.suits-showcase-card>img').getAttribute('src')).endsWith(asset));
  if(faction==='Crystalline')assert.equal(await page.locator('.suits-showcase-rank.top').innerText(),asset.match(/(\d+)-foil/)[1]);
  await page.evaluate(()=>complete('success'));await page.locator('#session-status').waitFor({state:'hidden'});
 }
 // The normal-motion showcase must actually use the approved Crystalline loop.
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>{Math.random=()=>.98;startRestore()});
 await page.locator('#suits-session-showcase').waitFor({state:'visible'});
 assert.ok((await page.locator('.suits-showcase-card>img').getAttribute('src')).endsWith('crystalline-first-edition-v1191/12-animated.webp'));
 assert.equal(await page.locator('.suits-showcase-rank.top').innerText(),'12');
 if(process.env.VISUAL_OUTPUT)await page.screenshot({path:process.env.VISUAL_OUTPUT+'-crystalline.png'});
 await page.evaluate(()=>complete('success'));await page.locator('#session-status').waitFor({state:'hidden'});
 await page.evaluate(()=>complete('network'));assert.ok(await page.locator('#session-retry').isVisible());assert.ok(!await page.locator('#session-status svg').isVisible());
 await page.evaluate(()=>prepareRetry());await page.locator('#session-retry').click();await page.locator('#session-status').waitFor({state:'hidden'});
 await page.evaluate(()=>complete('expired'));assert.ok(await page.locator('#onboarding').isVisible());assert.ok(!await page.locator('#session-status').isVisible());
 await page.reload();await page.evaluate(()=>{startRestore();suitsLaunchReady();complete('success')});
 await page.locator('#session-status').waitFor({state:'hidden'});await page.waitForTimeout(450);assert.equal(await page.locator('.suits-showcase-card').count(),0);
 await page.route('**/assets/diamonds-collector-v1165/12.webp',route=>route.abort());
 await page.reload();await page.evaluate(()=>{startRestore();suitsLaunchReady()});await page.waitForTimeout(800);
 assert.ok(await page.locator('#session-message').isVisible());assert.ok(!await page.locator('#suits-session-showcase').isVisible());assert.ok(!await page.locator('.suits-showcase-tagline').isVisible());
 await page.evaluate(()=>complete('success'));await page.locator('#session-status').waitFor({state:'hidden'});
 await page.reload();await page.evaluate(()=>suitsLaunchFailed());assert.ok(await page.locator('#suits-launch-retry').isVisible());assert.ok(!await page.locator('#suits-launch svg').isVisible());
 console.log('PASS: startup, four morphs and loop, real foil showcase and tilt, fresh random cards including all four Crystalline tiers on repeated restores, five viewport sizes, reduced motion, fast success, asset fallback, connection retry, expired session and boot error');
}finally{await browser?.close();server.close()}
