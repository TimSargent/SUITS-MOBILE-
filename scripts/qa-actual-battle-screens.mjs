import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png','.svg':'image/svg','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{const path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404);res.end();return}res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});mkdirSync('qa-screens',{recursive:true});
const roster=[{id:'me',faction:'Boffin',life:12,cp:8,played:[8],handCount:4,deckCount:5,discardCount:3,cardsLeft:9,limit:3,eliminated:false,ability:null,targetLocked:true},{id:'op',faction:'Diamonds',life:10,cp:5,played:[7,11],handCount:3,deckCount:5,discardCount:3,cardsLeft:8,limit:3,eliminated:false,ability:null,targetLocked:true}];
const lobby={me:'me',room:{id:'qa-room',name:'Practice Table',host:'me',status:'locked',capacity:5},seats:[{player:'me',name:'Avador',faction:'Boffin',active:true},{player:'op',name:'Josh',faction:'Diamonds',active:true}],match:{id:'qa-match',engineVersion:1,version:7,round:2,startingHp:15,careerFlow:true,specialized:true,arsenal:true,phase:'combat',turn:'me',deadline:Date.now()+15000,fog:{active:false},players:roster,ownHand:[2,4,9,13],ownLegal:[2,4,9,13],ownDiscard:[3,5,6],ownTarget:'op',ownAbilities:[],history:[],abilityEvents:[]}};
try{
 for(const mode of ['career','tables']){
  const page=await browser.newPage({viewport:{width:430,height:932},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  const path=mode==='career'?'accounts-v070.html':'tables-lab.html';
  await page.route(base+'/'+path,async route=>{
   let h=readFileSync(path,'utf8');
   if(mode==='career'){
    const anchor='showHome();initOnboarding();setInterval(refreshPresence,4000);';
    assert.ok(h.includes(anchor),'Career bootstrap changed');
    // Only replace login bootstrap with a local state fixture. Actual render() and every stylesheet stay intact.
    h=h.replace(anchor,`home=false;mode='career';profile.nickname='Avador';$('home').hidden=true;$('home-back').hidden=false;$('rules').hidden=true;$('game').hidden=false;matchId='qa-match';s=start(['Boffin','Diamonds'],{...standardRules(),life:15,phasedRounds:true});s.round=2;s.phase='play';s.turn=0;Object.assign(s.players[0],{life:12,cp:8,hand:[2,4,9,13],played:[8],deck:[7,10,11,12,14],discard:[3,5,6]});Object.assign(s.players[1],{life:10,cp:5,hand:[2,4,9],played:[7,11],deck:[8,10,12,13,14],discard:[3,5,6]});render();window.fixtureReady=true;`);
   }else{
    const anchor='await poll();setInterval(poll,900);setInterval(paintClock,200);';
    assert.ok(h.includes(anchor),'Tables bootstrap changed');
    h=h.replace(anchor,'state='+JSON.stringify(lobby)+';state.match.deadline=Date.now()+15000;render(state);window.fixtureReady=true;');
   }
   await route.fulfill({body:h,contentType:'text/html'});
  });
  await page.goto(base+'/'+path);
  await page.waitForFunction(()=>window.fixtureReady===true,{timeout:15000});
  await page.evaluate(async()=>{await document.fonts.ready;for(const d of document.querySelectorAll('dialog[open]'))d.close()});
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.table-layout .arena.v11-zoned').count(),1);
  assert.equal(await page.locator('.table-layout .arena-side').count(),2);
  assert.ok(await page.locator('.table-layout .hand .card').count()===4);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'qa-screens/'+mode+'.png'});
  console.log(mode+' captured from actual production renderer');
  await page.close();
 }
 // Combine original screenshots without altering either screen.
 const page=await browser.newPage({viewport:{width:900,height:974},deviceScaleFactor:1});
 const data=n=>'data:image/png;base64,'+readFileSync('qa-screens/'+n+'.png').toString('base64');
 await page.setContent('<body style="margin:0;background:#202226;color:white;font:16px system-ui;display:flex;gap:20px;justify-content:center"><div style="text-align:center">CAREER<br><img width="430" height="932" src="'+data('career')+'"></div><div style="text-align:center">TABLES<br><img width="430" height="932" src="'+data('tables')+'"></div></body>');
 await page.screenshot({path:'qa-screens/comparison.png'});await page.close();
}finally{await browser.close();server.close()}
