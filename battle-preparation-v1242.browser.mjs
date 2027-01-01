import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium',out=resolve('preparation-review',engine);mkdirSync(out,{recursive:true});
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const all=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline','Mimics','Predator'];
const server=createServer((req,res)=>{const p=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(resolve('.')+'/')||!existsSync(p)||!statSync(p).isFile()){res.writeHead(404).end();return}res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(readFileSync(p))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true});
const apiStub=`
 Object.assign(API,{auth:async()=>({user:{id:'qa'}}),user:async()=>({id:'qa'}),loadDecks:async()=>({uid:'qa',profile:{},data:{active:'starter:Alien Collective',decks:[]}}),saveDecks:async()=>{},rankLabels:async()=>[],collectibleDecks:async()=>({uid:'qa',decks:[]}),multiplayer:async()=>({uid:'qa',online:[],matches:[]}),getAdvisorPreference:async()=>true,loadPreferences:async()=>({}),profile:async()=>({})});
`;
try{
for(const [width,height] of [[320,667],[390,844],[768,1024],[1440,900]]){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=route.request().url();if(!url.startsWith(base+'/'))return route.abort();const file=new URL(url).pathname.slice(1);
  if(!['accounts-v070.html','multiplayer-v100.html','tables-lab.html'].includes(file))return route.continue();
  let h=readFileSync(file,'utf8');
  if(file==='accounts-v070.html'){
   // Use actual production menu fixture and markup, with only auth removed.
   const existing=readFileSync('suits-live-v110.browser.mjs','utf8');
   const start=existing.indexOf('const fixture=`')+15,end=existing.indexOf('`;\n  html=html.replace',start);
   let script=existing.slice(start,end);
   assert.ok(script.startsWith('<script type="module">'));
   script=script.replace("['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator']",JSON.stringify(all)+".concat(id==='e'?['random']:[])").replace("if(id==='career'||id==='competitive')$(id+'-slot').append($('setup'));","if(id==='career'||id==='competitive'){ $('mode').value=id; $('e').value=id==='career'?'random':'Verd'; $('setup-title').textContent=id==='career'?'Career match':'Competitive match'; $(id+'-slot').append($('setup')); }");
   script=script.replace("window.suitsLaunchReady?.();window.fixtureReady=true;",`
    const pick=document.createElement('select');pick.setAttribute('aria-label','Deck loadout');for(const f of ${JSON.stringify(all)})pick.add(new Option(f,f));$('solo-deck-choice').append(pick);
    function briefs(){const f=$('f').value,e=$('e').value;$('player-alien-brief').hidden=f!=='Alien Collective';$('all-in-brief').hidden=f!=='Verd';$('infiltration-brief').hidden=f!=='Afton Down';$('signature-brief').hidden=true;$('predator-brief').hidden=![f,e].includes('Predator');$('new-race-brief').hidden=![f,e].includes('Crystalline');$('mimic-brief').hidden=![f,e].includes('Mimics');$('alien-brief').hidden=e!=='Alien Collective';$('style').closest('.setup-field').hidden=e==='Alien Collective'}
    for(const id of ['f','e'])$(id).addEventListener('change',briefs);pick.onchange=()=>{$('f').value=pick.value;$('f').dispatchEvent(new Event('change'));window.setDeck(pick.value,pick.value)};
    window.suitsLaunchReady?.();window.fixtureReady=true;
   `);
   h=h.replace(/<script type="module">[\s\S]*?<\/script>/,()=>script);
  }else if(file==='multiplayer-v100.html'){
   const a='const realApi=accounts(localStorage,()=>{});';assert.ok(h.includes(a));h=h.replace(a,a+apiStub.replace('API','realApi'));
   const end='if(!privateTest)void diamondCollection.load();queuePoll(0);setInterval(tickClock,200);setInterval(()=>{if(!document.hidden&&!needsSync&&!busy)checkIn()},5000);';assert.ok(h.includes(end));h=h.replace(end,`window.drawPreparation=d=>{snapshot=d;drawLobby(d);document.body.dataset.screen='lobby';$('lobby').hidden=false;window.suitsLaunchReady?.();};`);
  }else{
   const a="const api=accounts(localStorage,()=>{}),publicAppearance=";assert.ok(h.includes(a));h=h.replace(a,"const api=accounts(localStorage,()=>{});"+apiStub.replace('API','api')+"const publicAppearance=");
   const end='void loadTableDecks();void diamondCollection.load();void poll();setInterval(poll,900);setInterval(paintClock,200);';assert.ok(h.includes(end));h=h.replace(end,`await tableDecks.load();window.drawPreparation=s=>{state=s;signature='';render(s);};`);
  }
  await route.fulfill({body:h,contentType:'text/html'});
 });
 const fit=async label=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+' horizontal overflow '+width);await page.screenshot({path:resolve(out,width+'-'+label+'.png'),fullPage:true});};
 await page.goto(base+'/accounts-v070.html');await page.waitForFunction(()=>window.fixtureReady);await page.evaluate(()=>window.finishRestore());
 assert.equal(await page.locator('.v1180-hero-title').textContent(),'CAREER MODE');assert.ok(await page.locator('#multiplayer-nav').isVisible());assert.ok(await page.locator('.v1180-daily').isVisible());assert.equal(await page.locator('#competitive').isVisible(),false);assert.equal(await page.locator('#rules-nav').isVisible(),false);assert.equal(await page.locator('.v1180-tables').count(),0);
 assert.equal(await page.locator('#multiplayer-nav-drawer a.menu-action').first().getAttribute('href'),'./multiplayer-v100.html?v=1247');
 await page.waitForFunction(()=>!document.querySelector('.v1180-art-front').hidden);await page.evaluate(()=>document.fonts.ready);
 const hero=await page.locator('#career').evaluate(el=>{const text=el.querySelector('.v1180-hero-title').getBoundingClientRect(),art=el.querySelector('.v1180-art-front').getBoundingClientRect(),sub=el.querySelector('.v1180-hero-copy small').getBoundingClientRect();return {titleRight:text.right,subtitleRight:sub.right,artLeft:art.left}});
 if(width<640)assert.ok(hero.titleRight<=hero.artLeft+2&&hero.subtitleRight<=hero.artLeft+2,'Career label overlaps artwork: '+JSON.stringify(hero));
 await page.evaluate(()=>document.getElementById('active-players').textContent='3 online');await fit('play-menu');await page.locator('#career').click();assert.ok(await page.locator('#career-custom-ai').isVisible());assert.ok(await page.locator('#rules-nav').isVisible());
 assert.equal(await page.locator('#v11-match-settings-panel').getAttribute('open'),null);assert.equal(await page.locator('#prep-opponent-summary').isVisible(),true);assert.equal(await page.locator('#new').isVisible(),true);
 for(const f of all){await page.locator('#solo-deck-choice select').selectOption(f);assert.match(await page.locator('.prep-brief strong').first().textContent(),new RegExp(f));}
 await fit('career');await page.locator('#v11-match-settings-panel summary').click();await page.locator('#hp').fill('20');assert.match(await page.locator('.prep-meta').textContent(),/Practice/);
 for(const f of all){await page.locator('#e').selectOption(f);assert.match(await page.locator('#prep-opponent-summary').textContent(),new RegExp(f));}
 await page.locator('#e').selectOption('Alien Collective');assert.ok(await page.locator('#alien-tier').isVisible());await fit('career-advanced');
 await page.locator('#career-custom-ai').click();assert.equal(await page.locator('#prep-primary-options').isVisible(),true);assert.equal(await page.locator('#v11-match-settings-panel').getAttribute('open'),null);await page.locator('#e').selectOption('Boffin');assert.ok(await page.locator('.v11-options').isVisible());await fit('competitive');
 await page.goto(base+'/multiplayer-v100.html');await page.waitForFunction(()=>typeof window.drawPreparation==='function');await page.evaluate(()=>window.drawPreparation({uid:'qa',online:[{id:'friend',name:'QA Friend',busy:false}],matches:[],skill:null}));await page.waitForFunction(()=>!document.querySelector('#lobby-deck-picker select').disabled);
 assert.equal(await page.locator('#invitations').isVisible(),false);assert.equal(await page.locator('#service-record-panel').getAttribute('open'),null);await page.locator('[data-lobby-mode=social]').click();assert.ok(await page.locator('#people').getByText('Invite',{exact:true}).isVisible());await fit('warfare-social');
 await page.locator('#lobby-mode-back').click();await page.locator('[data-lobby-mode=ranked]').click();assert.ok(await page.locator('#ranked-deck-notice').isVisible());assert.equal(await page.locator('#lobby-deck-picker select option').count(),4);await fit('warfare-ranked');
 await page.goto(base+'/tables-lab.html');await page.waitForFunction(()=>typeof window.drawPreparation==='function');const empty={me:'qa',room:null,seats:[],incoming:[],outgoing:[],available:[],public_rooms:[]};await page.evaluate(s=>window.drawPreparation(s),empty);assert.equal(await page.locator('[data-prep-key=host]').getAttribute('open'),null);assert.equal(await page.getByText('Public tables',{exact:true}).isVisible(),true);await fit('tables-lobby');
 await page.locator('[data-prep-key=host]>summary').click();assert.ok(await page.getByText('Create table',{exact:true}).isVisible());assert.equal(await page.locator('[data-prep-key=host-advanced]').getAttribute('open'),null);await fit('tables-host');
 const room={...empty,room:{id:'r',name:'QA table',host:'qa',capacity:5,status:'open',starting_hp:15},seats:[{player:'qa',name:'QA Host',active:true,ready:true,faction:'Alien Collective'},{player:'friend',name:'QA Friend',active:true,ready:true,faction:'Verd'}]};await page.evaluate(s=>window.drawPreparation(s),room);assert.equal(await page.getByRole('button',{name:'Begin with 2 players'}).isEnabled(),true);await fit('tables-ready');room.seats[1].ready=false;await page.evaluate(s=>window.drawPreparation(s),room);assert.equal(await page.getByRole('button',{name:'Begin with 2 players'}).isEnabled(),false);
 await page.goto(base+'/academy-v080.html');assert.ok(await page.getByText('Start guided training',{exact:true}).isVisible());await fit('academy');
 assert.deepEqual(errors,[],engine+' '+width+' page errors');await page.close();console.log(engine,width,'preparation passed');
}
}finally{await browser.close();server.close()}
