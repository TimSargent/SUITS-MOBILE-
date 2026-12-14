import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png','.svg':'image/svg','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{const path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404);res.end();return}res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});mkdirSync('qa-screens',{recursive:true});
const options=[{id:'overclock',name:'Overclock',cost:4,desc:'Choose a card in hand. +4 score if deployed.',available:true},{id:'advanced',name:'Advanced Recon',cost:7,desc:'Reveal the target hand and discard one card from each hand.',available:true},{id:'singularity',name:'Singularity',cost:12,desc:'Double your highest deployed card value.',available:false},{id:'surveil',name:'Surveillance',cost:1,desc:'Reveal one card from the target hand.',available:true},{id:'analysis',name:'Data Analysis',cost:3,desc:'Reveal three cards from the target hand.',available:true}];
const players=['Boffin','Diamonds'].map((faction,i)=>({id:'p'+i,faction,life:12-i*2,cp:i?5:8,played:[],handCount:5,deckCount:5,discardCount:3,cardsLeft:10,limit:3,eliminated:false,ability:null,targetLocked:false,commandLocked:false}));
const lobby={me:'p0',room:{id:'qa-room',name:'Practice Table',host:'p0',status:'locked',capacity:5},seats:players.map((p,i)=>({player:p.id,name:i?'Josh':'Avador',faction:p.faction,active:true})),match:{id:'qa-match',engineVersion:1,version:7,round:2,startingHp:15,careerFlow:true,specialized:true,arsenal:true,phase:'command',turn:null,deadline:Date.now()+20000,fog:{active:false},players,ownHand:[2,4,8,9,13],ownLegal:[2,4,8,9,13],ownDiscard:[3,5,6],ownTarget:null,ownAbilities:options,history:[],abilityEvents:[]}};
try{
 for(const mode of ['career','tables'])for(const [width,height] of [[375,667],[430,932]]){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
 const path=mode==='career'?'accounts-v070.html':'tables-lab.html';
 await page.route(base+'/'+path,async route=>{let h=readFileSync(path,'utf8');
 if(mode==='career'){const anchor='showHome();initOnboarding();setInterval(refreshPresence,4000);';assert.ok(h.includes(anchor));h=h.replace(anchor,`home=false;mode='career';profile.nickname='Avador';$('home').hidden=true;$('home-back').hidden=false;$('rules').hidden=true;$('game').hidden=false;matchId='qa-match';s=start(['Boffin','Diamonds'],{...standardRules(),life:15,phasedRounds:true});s.round=2;s.phase='shop';s.turn=0;s.cfg.abilityAccess=[['overclock','advanced','singularity','surveil','analysis'],[]];Object.assign(s.players[0],{life:12,cp:8,hand:[2,4,8,9,13],played:[],deck:[7,10,11,12,14],discard:[3,5,6]});shopChoice='overclock';render();window.fixtureReady=true;`)}
 else {const anchor='await poll();setInterval(poll,900);setInterval(paintClock,200);';assert.ok(h.includes(anchor));h=h.replace(anchor,'state='+JSON.stringify(lobby)+';state.match.deadline=Date.now()+20000;render(state);paintClock();window.fixtureReady=true;')}
 await route.fulfill({body:h,contentType:'text/html'})});
 await page.goto(base+'/'+path);await page.waitForFunction(()=>window.fixtureReady===true,{timeout:15000});await page.evaluate(async()=>{await document.fonts.ready});
 if(mode==='tables')await page.locator('.shop>button').filter({hasText:'Overclock'}).click();
 await page.waitForTimeout(250);
 const stats=await page.locator('.shop').first().evaluate(panel=>{const buttons=[...panel.querySelectorAll(':scope>button:not(.primary):not(.card)')];return {count:buttons.length,selected:buttons.some(b=>b.classList.contains('selected')),gaps:buttons.slice(1).map((b,i)=>b.getBoundingClientRect().top-buttons[i].getBoundingClientRect().bottom),styles:buttons.map(b=>{const s=getComputedStyle(b);return {disabled:b.disabled,opacity:s.opacity,border:s.borderTopWidth,shadow:s.boxShadow,padding:s.padding,outline:s.outlineStyle}})}});
 assert.ok(stats.count>=3);assert.ok(stats.selected);assert.ok(stats.gaps.every(g=>g>=8),'button gap '+JSON.stringify(stats));assert.ok(stats.styles.every(s=>s.border==='1px'&&s.outline==='none'&&s.opacity==='1'&&(s.shadow==='none'||s.shadow.includes('inset'))),'button styles '+JSON.stringify(stats));assert.deepEqual(errors,[]);
 await page.screenshot({path:'qa-screens/'+mode+'-'+width+'.png'});
 console.log(mode+' '+width+' '+JSON.stringify(stats));await page.close();
 }
}finally{await browser.close();server.close()}
