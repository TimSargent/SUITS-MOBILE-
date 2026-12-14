import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png','.svg':'image/svg','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{const path=resolve('.','.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404);res.end();return}res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});mkdirSync('qa-screens',{recursive:true});
const names=['Avador','Josh','Andrew','Brandon','Erica'],factions=['Boffin','Diamonds','Verd','Afton Down','Alien Collective'];
try{
 for(const n of [3,5]){
 const ids=names.slice(0,n).map((_,i)=>'p'+i),players=ids.map((id,i)=>({id,faction:factions[i],life:[12,10,14,9,13][i],cp:5,played:[],handCount:5,deckCount:5,discardCount:3,cardsLeft:10,limit:3,eliminated:false,ability:null,targetLocked:false,commandLocked:true}));
 const lobby={me:ids[0],room:{id:'qa-room',name:'Practice Table',host:ids[0],status:'locked',capacity:5},seats:ids.map((player,i)=>({player,name:names[i],faction:factions[i],active:true})),match:{id:'qa-match',engineVersion:1,version:7,round:2,startingHp:15,careerFlow:true,specialized:true,arsenal:true,phase:'targeting',turn:null,deadline:Date.now()+15000,fog:{active:false},players,ownHand:[2,4,8,9,13],ownLegal:[2,4,8,9,13],ownDiscard:[3,5,6],ownTarget:null,ownAbilities:[],history:[],abilityEvents:[]}};
 const page=await browser.newPage({viewport:{width:430,height:932},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
 await page.route(base+'/tables-lab.html',async route=>{let h=readFileSync('tables-lab.html','utf8');const anchor='await poll();setInterval(poll,900);setInterval(paintClock,200);';assert.ok(h.includes(anchor));h=h.replace(anchor,'state='+JSON.stringify(lobby)+';state.match.deadline=Date.now()+15000;render(state);paintClock();window.fixtureReady=true;');await route.fulfill({body:h,contentType:'text/html'})});
 await page.goto(base+'/tables-lab.html');await page.waitForFunction(()=>window.fixtureReady===true,{timeout:15000});await page.evaluate(async()=>{await document.fonts.ready});await page.waitForTimeout(300);
 assert.equal(await page.locator('.table-seat.selectable').count(),n-1);assert.equal(await page.locator('.table-seat.target').count(),0);assert.ok(await page.getByRole('button',{name:'Choose an opponent',exact:true}).isDisabled());assert.deepEqual(errors,[]);
 await page.screenshot({path:'qa-screens/target-'+n+'-players.png'});
 console.log(n+' player target selection captured from actual production renderer');
 await page.close();
 }
}finally{await browser.close();server.close()}
