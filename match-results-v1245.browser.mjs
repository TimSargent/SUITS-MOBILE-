import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium',out=resolve(process.env.VISUAL_OUTPUT||'visual-results/results',engine);
mkdirSync(out,{recursive:true});
const server=createServer((req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;if(p==='/'){res.setHeader('Content-Type','text/html');return res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/match-results-v1245.css"><link rel="stylesheet" href="/screen-centering-v1245.css"><style>main{height:calc(100dvh - 16px);overflow-y:auto}body{margin:8px;background:#101215;font:16px system-ui;color:white}button{padding:10px;font:inherit}</style><main class="result-screen"></main><script type="module">import * as r from "/match-results-v1245.mjs";window.r=r</script>')}res.setHeader('Content-Type',p.endsWith('.css')?'text/css':'application/javascript');res.end(readFileSync('.'+p))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true});
try{
 const factions=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
 const modes=['Career','Competitive','Practice','Ranked Warfare','Social Warfare','Tables'];
 for(const [width,height] of [[320,568],[390,844],[1024,768]]){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>!!window.r);
 for(const [i,f] of factions.entries())for(const [j,mode] of modes.entries()){
 const kind=['win','loss','draw'][(i+j)%3],title={win:'Victory',loss:'Defeat',draw:'Draw'}[kind];
 await page.evaluate(({f,mode,kind,title,j,factions})=>{const r=window.r,profile={progression:{accountXp:1500,factionXp:{[f]:1000}}};const seats=(j===5?factions.slice(0,5):[f,'Diamonds']).map((faction,i)=>({faction,name:i?'Opponent '+i:'You',hp:i?0:11,color:'#83c3f5'}));document.querySelector('main').innerHTML=r.resultHero(title,kind,'Round limit · 5 engagements',mode)+r.resultSeats(seats)+(mode==='Practice'?'<section class="result-reward">Practice match · no XP</section>':'<section class="result-reward">'+r.onlineRewardMarkup(150)+r.resultLevel(1500)+'</section>'+r.resultProgress(profile,f))+r.resultDisclosure('history','Match history','<p>Engagement 1</p>')+'<div class="result-dock"><button>Return</button><button class="primary">Continue</button></div>'},{f,mode,kind,title,j,factions});
 assert.equal(await page.locator('.result-hero').getAttribute('data-result'),kind);assert.equal(await page.locator('.result-disclosure').getAttribute('open'),null);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('summary').click();assert.equal(await page.locator('.result-disclosure').getAttribute('open'),'');
 await page.locator('summary').click();
 await page.evaluate(()=>document.querySelector('main').scrollTop=0);
 await page.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));
 const gaps=await page.locator('main').evaluate(el=>{const r=el.getBoundingClientRect(),a=el.firstElementChild.getBoundingClientRect(),b=el.lastElementChild.getBoundingClientRect();return {top:a.top-r.top,bottom:r.bottom-b.bottom,overflow:el.scrollHeight-el.clientHeight}});
 assert.ok(gaps.top>=-1,JSON.stringify({width,height,f,mode,gaps}));
 if(gaps.overflow<=1)assert.ok(Math.abs(gaps.top-gaps.bottom)<=4,JSON.stringify({width,height,f,mode,gaps}));
 if(width===390||i===0)await page.screenshot({path:out+'/'+width+'-'+f.replaceAll(' ','-')+'-'+mode.replaceAll(' ','-')+'.png',fullPage:true});
 }
 await page.close();
 }
 console.log(engine,'108 faction/mode/viewport result presentation combinations pass');
}finally{await browser.close();server.close()}
