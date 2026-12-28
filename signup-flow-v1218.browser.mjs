import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

// Mount the production account dialog + production handler, stub all account/network
// responses with deterministic non-player fixtures. Never contact production.
const source=readFileSync('accounts-v070.html','utf8');
const dialog=source.match(/<dialog id="onboarding"[\s\S]*?<\/dialog>/)[0];
const handler=source.slice(source.indexOf('function initOnboarding()'),source.indexOf('\nfunction showHome()'));
assert.match(handler,/void resumeSession\(\)/);
const fixturePage=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/battle-ui-v1029.css"><link rel="stylesheet" href="/signup-flow-v1218.css"><link rel="stylesheet" href="/suits-stencil-v1033.css"><link rel="stylesheet" href="/faction-emblems-v1112.css"><link rel="stylesheet" href="/diamonds-collector-v1165.css"><link rel="stylesheet" href="/crystalline-cards-v1191.css"><link rel="stylesheet" href="/collective-cards-v1199.css"><link rel="stylesheet" href="/card-print-standard-v1201.css"><link rel="stylesheet" href="/signup-welcome-v1235.css"></head><body style="background:#101114;color:white;font-family:system-ui"><main id="home"><h1>SUITS main menu</h1></main><div id="session-status"><span id="session-message"></span><button id="session-retry">Retry</button></div><button id="confirm-sign-out">Sign out</button><button id="cancel-sign-out">Cancel</button><div id="sign-out-status"></div><input id="nickname"><select id="f"><option>Diamonds</option></select><div id="dev-room-menu"></div>${dialog}<script type="module">
import {mountPasswordControls,validSignupEmail,authErrorMessage} from '/signup-form-v1187.mjs';
import {accountView,resendSeconds,callsignError,validCallsign,mailWait,rememberMailWait,forgetMailWait,rememberRecovery,recoveryPending,forgetRecovery,emailThrottled,mailDeliveryUncertain} from '/signup-flow-v1218.mjs';
const $=id=>document.getElementById(id),factions=['Diamonds','Verd','Afton Down','Boffin'],neon=['red','green','gold','blue'],symbols=['♦','♣','♥','♠'],factionLabel=f=>f;
let accountReady=false,accountMode='email-login',upgradePending=false,recoverySession=false,profile={nickname:'Guest'},liveRankedSkill=null,rankReady=false,persisted=null,referralOwner=null,referralUnlocked=false;
const storage=localStorage, blank=()=>({id:'fixture-profile',nickname:'Guest',history:[],xp:0}),save=p=>p,rankBook={clear(){}},decks={ready:true,active:{faction:'Diamonds'}},diamondCollection={state:'ready'};
const getVerified=()=>({id:'fixture-user',email:'fixture@example.com',email_confirmed_at:'2026-12-23',is_anonymous:false,user_metadata:{}});
const fixture=window.__fixture={verified:location.search.includes('case=recovery-resume'),session:location.search.includes('case=recovery-resume'),claimed:null,requests:[],failSetup:false,failPassword:false,failCallback:location.search.includes('case=callback-retry'),failMail:false};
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
const types={'.css':'text/css','.mjs':'application/javascript','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.svg':'image/svg'};
const server=createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname==='/fixture'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fixturePage)}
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
 // Actual public card assets + responsive marketing and auth layout. No production account traffic.
 for(const [width,height] of [[320,568],[390,844],[430,932],[768,1024],[1024,768],[1440,900]]){
  await page.setViewportSize({width,height});
  await page.goto(base+'/fixture');await mode('email-login');
  await page.locator('.welcome-card-gallery img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  assert.equal(await page.evaluate(()=>document.characterSet),'UTF-8');
  assert.match(await page.locator('.welcome-card-gallery').innerText(),/♦/);
  assert.match(await page.locator('.welcome-free').innerText(),/·/);
  assert.match(await page.locator('.welcome-details').innerText(),/2–5 players/);
  const state=await page.evaluate(()=>{
   const dialog=document.getElementById('onboarding'),gallery=document.querySelector('.welcome-card-gallery'),hero=document.querySelector('.welcome-hero'),form=document.getElementById('onboard-form');
   const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
   return {dialog:box(dialog),hero:box(hero),form:box(form),scrollWidth:dialog.scrollWidth,clientWidth:dialog.clientWidth,scrollTop:dialog.scrollTop,galleryOverflow:gallery.scrollWidth-gallery.clientWidth,cards:[...gallery.querySelectorAll('img')].map(img=>({naturalWidth:img.naturalWidth,card:box(img.closest('.welcome-card'))})),heroHeading:box(document.getElementById('welcome-headline'))};
  });
  assert.equal(state.cards.length,6);assert.ok(state.cards.every(c=>c.naturalWidth>0&&c.card.width>=60&&c.card.height>c.card.width),JSON.stringify(state));
  assert.ok(state.scrollWidth<=state.clientWidth+2,JSON.stringify({width,state}));
  assert.ok(state.heroHeading.y>=0&&state.heroHeading.y<height,JSON.stringify({width,state}));
  if(width<=880)assert.ok(state.hero.bottom<=state.form.y+2&&state.galleryOverflow>0,JSON.stringify(state));
  else assert.ok(state.hero.right<=state.form.x+2&&state.galleryOverflow<=2,JSON.stringify(state));
  await shot('welcome-'+width+'x'+height);
  if(width<=880){
   await page.locator('.welcome-card-gallery').evaluate(el=>el.scrollLeft=el.scrollWidth);
   const g=await page.locator('.welcome-card-gallery').evaluate(el=>({x:el.scrollLeft,max:el.scrollWidth-el.clientWidth}));
   assert.ok(g.x>0&&Math.abs(g.max-g.x)<3,JSON.stringify(g));
   await page.locator('#welcome-game-title').scrollIntoViewIfNeeded();await shot('welcome-details-'+width+'x'+height);
  }
  await page.locator('#account-switch').scrollIntoViewIfNeeded();
  await page.locator('#account-switch').click();await mode('register');
  assert.equal(await page.locator('.welcome-hero').isVisible(),false);
  assert.equal(await page.locator('.welcome-details').isVisible(),false);
  await page.locator('#account-switch').click();await mode('email-login');
  assert.ok(await page.locator('.welcome-hero').isVisible());
 }
 await page.setViewportSize({width:390,height:844});await page.goto(base+'/fixture');await mode('email-login');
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
 assert.deepEqual(errors,[]);console.log('Signup account flow passed: '+engine);
}finally{await browser.close();server.close()}

