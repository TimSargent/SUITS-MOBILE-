import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

// Mount the production account dialog + production handler, stub all account/network
// responses with deterministic non-player fixtures. Never contact production.
const source=readFileSync('accounts-v070.html','utf8');
const dialog=source.match(/<dialog id="onboarding"[\s\S]*?<\/dialog>/)[0];
const welcomeMarkup=source.slice(source.indexOf('<section id="suits-welcome"'),source.indexOf('<dialog id="onboarding"'));
const productionHead=source.slice(source.indexOf('<head>')+6,source.indexOf('</head>')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const handler=source.slice(source.indexOf('function initOnboarding()'),source.indexOf('\nfunction showHome()'));
assert.match(handler,/void resumeSession\(\)/);
const fixturePage=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/battle-ui-v1029.css"><link rel="stylesheet" href="/signup-flow-v1218.css"></head><body style="background:#101114;color:white;font-family:system-ui"><main id="home"><h1>SUITS main menu</h1></main><div id="session-status"><span id="session-message"></span><button id="session-retry">Retry</button></div><button id="confirm-sign-out">Sign out</button><button id="cancel-sign-out">Cancel</button><div id="sign-out-status"></div><input id="nickname"><select id="f"><option>Diamonds</option></select><div id="dev-room-menu"></div>${dialog}<script type="module">
import {mountWelcomeShowcase} from '/welcome-showcase-v1238.mjs';
import {mountPasswordControls,validSignupEmail,authErrorMessage} from '/signup-form-v1187.mjs';
import {accountView,resendSeconds,callsignError,validCallsign,mailWait,rememberMailWait,forgetMailWait,rememberRecovery,recoveryPending,forgetRecovery,emailThrottled,mailDeliveryUncertain} from '/signup-flow-v1218.mjs';
const $=id=>document.getElementById(id),factions=['Diamonds','Verd','Afton Down','Boffin'],neon=['red','green','gold','blue'],symbols=['♦','♣','♥','♠'],factionLabel=f=>f;
let accountReady=false,accountMode='email-login',upgradePending=false,recoverySession=false,profile={nickname:'Guest'},liveRankedSkill=null,rankReady=false,persisted=null,referralOwner=null,referralUnlocked=false;
const storage=localStorage, blank=()=>({id:'fixture-profile',nickname:'Guest',history:[],xp:0}),save=p=>p,rankBook={clear(){}},decks={ready:true,active:{faction:'Diamonds'}},diamondCollection={state:'ready'};
const getVerified=()=>({id:'fixture-user',email:'fixture@example.com',email_confirmed_at:'2026-12-23',is_anonymous:false,user_metadata:{}});
const returning=location.search.includes('returning=true');
const fixture=window.__fixture={verified:location.search.includes('case=recovery-resume')||returning,session:location.search.includes('case=recovery-resume')||returning,claimed:returning?'Returning Commander':null,requests:[],failSetup:false,failPassword:false,failCallback:location.search.includes('case=callback-retry'),failMail:false};
const syncCloud={
 async user(){return fixture.session?getVerified():null},
 async signup(email,password,name,faction){fixture.requests.push(['signup',email,name,faction]);assertNeverPassword(password)},
 async emailLogin(email,password){fixture.requests.push(['login',email]);assertNeverPassword(password);if(!fixture.verified)throw Object.assign(Error('Email not confirmed'),{code:'email_not_confirmed'});fixture.session=true},
 async login(name,password){fixture.requests.push(['callsign-login',name]);assertNeverPassword(password);fixture.session=true;fixture.verified=true;fixture.claimed=name},
 async restore(name,local,user){fixture.requests.push(['restore',name]);if(!fixture.verified&&!fixture.session)throw Error('Not verified');if(!fixture.claimed&&!name)throw Object.assign(Error('Choose a callsign'),{status:400,accountStep:'claim'});if(name==='Taken'&&!fixture.claimed)throw Object.assign(Error('Screen name unavailable'),{status:409,accountStep:'claim'});fixture.claimed ||= name;return {...local,nickname:fixture.claimed,accountUid:'fixture-user'}},
 async resend(email){fixture.requests.push(['resend',email])},
 async reset(email){fixture.requests.push(['reset',email]);if(fixture.failMail)throw Object.assign(Error('Rate limit'),{status:429,code:'over_email_send_rate_limit',retryAfterSeconds:120})},
 async verify(email,code,type){fixture.requests.push(['verify',type]);fixture.verified=true;fixture.session=true},
 async acceptRecovery(){fixture.requests.push(['accept-link']);if(fixture.failCallback){fixture.failCallback=false;throw Object.assign(Error('Temporary connection failure'),{network:true})}fixture.verified=true;fixture.session=true;return getVerified()},
 async changePassword(){fixture.requests.push(['password-changed']);if(fixture.failPassword)throw Object.assign(Error('Temporary connection failure'),{network:true})},async logout(){fixture.session=false;fixture.verified=false;fixture.claimed=null},sync(){},
 async devRoom(){return {allowed:false}}
};
function assertNeverPassword(p){if(!p)throw Error('Empty fixture password')}
function openOnboarding(){if(!$('onboarding').open)$('onboarding').showModal()}
async function loadDiamondCollection(){diamondCollection.state=fixture.failSetup?'error':'ready'}
async function loadAccountDecks(){decks.ready=!fixture.failSetup}
const advisor={async load(){}},playtestSettings={accountChanged(){}},soloAttempts={flush(){}},matchOutbox={flush(){}};
async function refreshProgress(){}async function refreshReferralEntitlement(){}async function refreshPresence(){}
function updateProfile(){document.body.dataset.ready='true'}
function showFirstLoginIntro(){}function closeFirstLoginIntro(){}
${handler}
initOnboarding();
</script></body></html>`;
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.mjs':'application/javascript','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname==='/fixture'){res.setHeader('Content-Type','text/html');return res.end(url.searchParams.has('welcome')?fixturePage.replace(/<head>[\s\S]*?<\/head>/,'<head>'+productionHead+'</head>').replace(dialog,welcomeMarkup+dialog):fixturePage)}
 const p=resolve('.','.'+url.pathname);if(!p.startsWith(resolve('.')+'/')||!existsSync(p)||!statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(readFileSync(p))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const engine=process.env.VISUAL_ENGINE||'chromium',browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(process.env.SUITS_BROWSER_EXECUTABLE?{executablePath:process.env.SUITS_BROWSER_EXECUTABLE}:{})});
const directory=resolve(process.env.VISUAL_OUTPUT||'signup-visual-results',engine);mkdirSync(directory,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const mode=async m=>{await page.locator('#onboarding[data-account-mode="'+m+'"]').waitFor({state:'visible'});assert.ok(await page.locator('#onboard-submit').isVisible());};
 const shot=async name=>{await page.evaluate(()=>document.fonts.ready);for(const input of ['#account-password','#account-confirm'])if(await page.locator(input).isVisible()){const field=await page.locator(input).boundingBox(),toggle=await page.locator('button[aria-controls="'+input.slice(1)+'"]').boundingBox();assert.ok(toggle.y>=field.y&&toggle.y+toggle.height<=field.y+field.height+1,JSON.stringify({field,toggle}))}await page.screenshot({path:resolve(directory,name+'.png'),animations:'disabled'});const r=await page.locator('#onboarding').boundingBox();assert.ok(r.y>=0&&r.y+r.height<=page.viewportSize().height+1,JSON.stringify(r));};
 await page.goto(base+'/fixture');await mode('email-login');
 assert.equal(await page.locator('#onboard-name').isVisible(),false);await shot('sign-in');
 await page.locator('#account-switch').click();await mode('register');assert.equal(await page.locator('#account-faction').isVisible(),false);assert.equal(await page.locator('#onboard-name').isVisible(),false);
 await page.locator('#account-email').fill('fixture@example.com');await page.locator('#account-password').fill('fixture123');await page.locator('#account-confirm').fill('wrong');await page.locator('#onboard-submit').click();assert.match(await page.locator('#onboard-status').innerText(),/Passwords do not match/);
 await page.locator('#account-confirm').fill('fixture123');assert.equal(await page.locator('#onboard-status').innerText(),'');await shot('create-account');await page.locator('#onboard-submit').click();await mode('await-link');
 assert.equal(await page.locator('#account-password').inputValue(),'');assert.equal(await page.locator('#account-resend').isDisabled(),true);assert.match(await page.locator('#account-destination').innerText(),/fixture@example.com/);await shot('verify-email');
 assert.deepEqual(await page.evaluate(()=>window.__fixture.requests[0]),['signup','fixture@example.com','','Diamonds']);
 await page.reload();await mode('await-link');assert.match(await page.locator('#account-destination').innerText(),/fixture@example.com/);
 assert.equal(await page.locator('#account-resend').isDisabled(),true);
 assert.equal(await page.locator('#account-password').inputValue(),'');
 assert.ok(!JSON.stringify(await page.evaluate(()=>Object.values(sessionStorage))).includes('fixture123'));
 
 await page.locator('#onboard-submit').click();await mode('email-login');await page.locator('#account-password').fill('fixture123');await page.locator('#onboard-submit').click();await mode('await-link');assert.match(await page.locator('#onboard-status').innerText(),/verify your email/);
 await page.evaluate(()=>window.__fixture.verified=true);
 await page.locator('#onboard-submit').click();await mode('email-login');await page.locator('#account-password').fill('fixture123');await page.locator('#onboard-submit').click();await mode('claim');
 await page.locator('#onboard-name').fill('Taken');await page.locator('#onboard-submit').click();await page.waitForFunction(()=>document.getElementById('onboard-status').textContent.includes('unavailable'));await page.locator('#onboard-name').fill('New Commander');assert.equal(await page.locator('#onboard-status').innerText(),'');await shot('callsign');
 await page.evaluate(()=>window.__fixture.failSetup=true);await page.locator('#onboard-submit').click();await mode('setup-retry');
 await page.evaluate(()=>window.__fixture.failSetup=false);await page.locator('#onboard-submit').click();await page.waitForFunction(()=>!document.getElementById('onboarding').open&&document.body.dataset.ready==='true');
 // Independent returning-player sessions keep screen-name login and recovery available.
 await page.goto(base+'/fixture');await mode('email-login');await page.locator('#account-email-login').click();await mode('login');await page.locator('#onboard-name').fill('Existing Commander');await page.locator('#account-password').fill('fixture123');await page.locator('#onboard-submit').click();await page.waitForFunction(()=>!document.getElementById('onboarding').open);
 await page.goto(base+'/fixture');await mode('email-login');await page.locator('#account-reset').click();await mode('reset');await page.locator('#account-email').fill('fixture@example.com');await page.locator('#onboard-submit').click();await mode('reset-sent');await shot('recovery-email');
 assert.equal(await page.locator('#account-resend').isDisabled(),true);
 await page.reload();await mode('reset-sent');assert.match(await page.locator('#account-destination').innerText(),/fixture@example.com/);
 // Advance only the synthetic fixture cooldown, not the production rate limit.
 await page.evaluate(()=>{const key='suits.email.wait.v1219',p=JSON.parse(sessionStorage.getItem(key));p.at-=121000;p.retryUntil-=121000;sessionStorage.setItem(key,JSON.stringify(p))});
 await page.reload();await mode('reset-sent');assert.match(await page.locator('#account-resend').innerText(),/Resend recovery/);
 await page.evaluate(()=>window.__fixture.failMail=true);await page.locator('#account-resend').click();
 await page.waitForFunction(()=>document.getElementById('onboard-status').textContent.includes('2 minutes'));
 assert.equal(await page.locator('#account-resend').isDisabled(),true);
 assert.deepEqual(await page.evaluate(()=>window.__fixture.requests),[['reset','fixture@example.com']]);
 await page.locator('#account-use-code').click();await mode('recovery');assert.equal(await page.locator('#account-code').isVisible(),true);
 await page.evaluate(()=>window.__fixture.failPassword=true);
 await page.locator('#account-code').fill('123456');await page.locator('#account-password').fill('fixture123');await page.locator('#account-confirm').fill('fixture123');
 await page.locator('#onboard-submit').click();await mode('new-password');
 await page.waitForFunction(()=>document.getElementById('onboard-status').textContent.includes('recovery session is still active'));
 assert.equal(await page.evaluate(()=>window.__fixture.requests.filter(r=>r[0]==='verify').length),1);
 await page.goto(base+'/fixture?case=recovery-resume');await mode('new-password');
 await page.goto(base+'/fixture?case=callback-retry#type=recovery&access_token=fixture&refresh_token=fixture');
 await page.locator('#session-retry').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>location.hash),'');
 await page.locator('#session-retry').click();await mode('new-password');
 assert.equal(await page.evaluate(()=>window.__fixture.requests.filter(r=>r[0]==='accept-link').length),2);
 
 await page.goto(base+'/fixture?case=recovery#type=recovery&access_token=fixture&refresh_token=fixture');await mode('new-password');await shot('new-password');
 await page.goto(base+'/fixture?case=signup#type=signup&access_token=fixture&refresh_token=fixture');await mode('claim');assert.equal(await page.locator('#account-password').isVisible(),false);
 await page.goto(base+'/fixture?case=expired#error=access_denied&error_code=otp_expired');await mode('email-login');assert.match(await page.locator('#onboard-status').innerText(),/expired/);
 // Short phone screen scrolls safely without overlapping or hiding controls.
 await page.goto(base+'/fixture');await mode('email-login');await page.setViewportSize({width:320,height:568});await page.locator('#account-switch').click();await mode('register');await shot('small-phone');await page.locator('#onboard-submit').scrollIntoViewIfNeeded();assert.ok(await page.locator('#onboard-submit').isVisible());
 assert.deepEqual(errors,[]);

 // Run the new welcome using actual production markup, full stylesheet set and
 // exact signup handler. All auth traffic is still a deterministic local fixture.
 const wp=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),welcomeErrors=[];
 wp.on('pageerror',e=>welcomeErrors.push(e.message));
 await wp.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const w=wp.locator('#suits-welcome'),stage=w.locator('.welcome-stage'),auth=wp.locator('#onboarding');
 const open=async()=>{await wp.goto(base+'/fixture?welcome=1');await w.waitFor({state:'visible'});assert.equal(await auth.isVisible(),false);await wp.evaluate(()=>document.fonts.ready)};
 const shotWelcome=async name=>{await wp.locator('.welcome-fan img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));await wp.screenshot({path:resolve(directory,name+'.png'),fullPage:false})};
 await open();
 assert.equal(await w.getAttribute('data-rotation-paused'),'true');
 const seen=[];
 for(let i=0;i<8;i++){
  const f=await stage.getAttribute('data-faction');seen.push(f);
  assert.equal(await w.locator('.welcome-card').count(),2);
  assert.equal(await w.locator('[data-collector-id],[data-deck-serial],[data-action]').count(),0);
  const stageBox=await stage.boundingBox(),front=await w.locator('.welcome-front').boundingBox();
  assert.ok(front.width>100&&front.x>=stageBox.x-1&&front.x+front.width<=stageBox.x+stageBox.width+1,'front card stays inside '+f);
  await shotWelcome('welcome-'+f.toLowerCase().replaceAll(' ','-'));
  await w.locator('#welcome-next').click();
 }
 assert.deepEqual(seen,['Boffin','Diamonds','Verd','Afton Down','Alien Collective','Crystalline','Predator','Mimics']);
 assert.equal(await stage.getAttribute('data-faction'),'Boffin');
 assert.ok(await w.locator('.welcome-create').isVisible());assert.ok(await w.locator('.welcome-signin').isVisible());
 // Check default motion advances a faction, pause suspends scheduling, and a
 // live reduced-motion change stops auto-rotation without disabling manual next.
 await wp.emulateMedia({reducedMotion:'no-preference'});await wp.waitForFunction(()=>document.querySelector('#suits-welcome').dataset.rotationPaused==='false');
 await wp.waitForFunction(()=>document.querySelector('.welcome-stage').dataset.faction==='Diamonds',{},{timeout:12000});
 await w.locator('#welcome-pause').click();assert.equal(await w.getAttribute('data-rotation-paused'),'true');
 await wp.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height,name] of [[320,568,'compact'],[390,844,'phone'],[834,1194,'tablet'],[1194,834,'tablet-landscape'],[1440,900,'desktop']]){
  await wp.setViewportSize({width,height});await open();
  const dims=await w.evaluate(el=>({scrollWidth:el.scrollWidth,width:el.clientWidth}));
  assert.ok(dims.scrollWidth<=dims.width+1,'no horizontal scroll: '+name);
  await w.locator('.welcome-create').scrollIntoViewIfNeeded();assert.ok(await w.locator('.welcome-create').isVisible());
  await w.locator('.welcome-signin').scrollIntoViewIfNeeded();assert.ok(await w.locator('.welcome-signin').isVisible());
  await w.evaluate(el=>el.scrollTop=0);
  await shotWelcome('welcome-layout-'+name);
 }
 // Both CTAs open the original form; Back safely clears attempted credentials.
 await open();
 await w.locator('.welcome-create').click();await auth.waitFor({state:'visible'});assert.equal(await auth.getAttribute('data-account-mode'),'register');
 await wp.locator('#account-email').fill('fixture@example.com');await wp.locator('#account-password').fill('fixture123');
 await wp.locator('#account-welcome-back').click();await w.waitFor({state:'visible'});assert.equal(await auth.isVisible(),false);
 await w.locator('.welcome-signin').click();await auth.waitFor({state:'visible'});assert.equal(await auth.getAttribute('data-account-mode'),'email-login');
 assert.equal(await wp.locator('#account-email').inputValue(),'');assert.equal(await wp.locator('#account-password').inputValue(),'');
 await wp.evaluate(()=>{window.__fixture.verified=true;window.__fixture.claimed='Existing Commander'});
 await wp.locator('#account-email').fill('fixture@example.com');await wp.locator('#account-password').fill('fixture123');await wp.locator('#onboard-submit').click();
 await wp.waitForFunction(()=>!document.getElementById('onboarding').open&&document.body.dataset.ready==='true');
 assert.equal(await w.isVisible(),false);assert.deepEqual(await wp.evaluate(()=>window.__fixture.requests.map(x=>x[0])),['login','restore']);
 // Verified session restores directly to the game, without welcome or form.
 await wp.goto(base+'/fixture?welcome=1&returning=true');await wp.waitForFunction(()=>document.body.dataset.ready==='true');assert.equal(await w.isVisible(),false);assert.equal(await auth.isVisible(),false);
 // Pending verification must also bypass welcome after reload; no real email sent.
 await open();await w.locator('.welcome-create').click();await wp.locator('#account-email').fill('fixture@example.com');await wp.locator('#account-password').fill('fixture123');await wp.locator('#account-confirm').fill('fixture123');await wp.locator('#onboard-submit').click();
 await auth.locator('#onboard-title').filter({hasText:'Check your email'}).waitFor();assert.equal(await wp.locator('#account-welcome-back').isVisible(),false);
 await wp.reload();await auth.waitFor({state:'visible'});assert.equal(await auth.getAttribute('data-account-mode'),'await-link');assert.equal(await w.isVisible(),false);
 assert.deepEqual(welcomeErrors,[]);await wp.close();
 const actual=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const actualErrors=[];actual.on('pageerror',e=>actualErrors.push(e.message));
 await actual.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const realWelcome=actual.locator('#suits-welcome'),realAuth=actual.locator('#onboarding');
 await actual.goto(base+'/accounts-v070.html?v=1238');await realWelcome.waitFor({state:'visible',timeout:25000});
 await actual.locator('.welcome-fan img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));await actual.evaluate(()=>document.fonts.ready);
 assert.equal(await realAuth.isVisible(),false);assert.ok(await actual.locator('#home').evaluate(el=>el.inert));
 const bounds=await realWelcome.evaluate(el=>({width:el.clientWidth,height:el.clientHeight,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight}));
 assert.ok(bounds.scrollWidth<=bounds.width+1);assert.ok(bounds.scrollHeight<=bounds.height+4,'full welcome fits standard phone');
 await actual.screenshot({path:resolve(directory,'welcome-production-phone.png')});
 await realWelcome.locator('.welcome-create').click();await realAuth.waitFor({state:'visible'});assert.equal(await realAuth.getAttribute('data-account-mode'),'register');
 await actual.locator('#account-welcome-back').click();await realWelcome.waitFor({state:'visible'});
 await realWelcome.locator('.welcome-signin').click();await realAuth.waitFor({state:'visible'});assert.equal(await realAuth.getAttribute('data-account-mode'),'email-login');
 await actual.screenshot({path:resolve(directory,'welcome-production-sign-in.png')});
 assert.deepEqual(actualErrors,[]);await actual.close();
 console.log('Welcome rotation, responsive layout and sign-in passed: '+engine);
 console.log('Signup account flow passed: '+engine);
}finally{await browser.close();server.close()}
