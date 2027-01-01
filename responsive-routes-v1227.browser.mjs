import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.VISUAL_ENGINE||'chromium',out=resolve(process.env.VISUAL_OUTPUT||'responsive-routes',engine);
mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=resolve('.','.'+decodeURIComponent(u.pathname));if(!p.startsWith(resolve('.')+'/')||!existsSync(p)||!statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(readFileSync(p))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox']}:{})});
const reports=[],failures=[];
try{
 for(const [width,height] of [[390,844],[768,850],[1024,700]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});
  await page.route('**/*',async r=>{
   const url=r.request().url();if(!url.startsWith(base))return r.abort();
   if(new URL(url).pathname!='/trading-table-ui-v1176.mjs')return r.continue();
   // Real trade UI and card renderer, local fixture only; never submit offers.
   const src=readFileSync('trading-table-ui-v1176.mjs','utf8');
   const anchor='api=accounts(localStorage,()=>{});';assert.ok(src.includes(anchor));
   const card={faction:'Diamonds',edition:1,serial:2,card_count:13,card_position:13,owner_user_id:'local-fixture',card_id:'DIA-01-00002-13',foil_positions:[]};
   return r.fulfill({contentType:'application/javascript',body:src.replace(anchor,'api=Object.assign(accounts(localStorage,()=>{}),{tradingTable:async(action)=>action==="overview"?{me:"Fixture commander",players:["Fixture recipient"],offers:[]}:action==="inventory"?{cards:[]}:action==="history"?{offers:[]}:Promise.reject(Error("Mutation blocked")),collectibleCards:async()=>({uid:"local-fixture",cards:['+JSON.stringify(card)+']})});')});
  });
  for(const [route,exercise] of [
   ['academy-v080.html',async()=>{
    for(const summary of await page.locator('details>summary').all())await summary.click();
    const a=page.locator('#a');await a.scrollIntoViewIfNeeded();
    await a.focus();await a.press('End');for(let i=0;i<4;i++)await a.press('ArrowLeft');assert.equal(await page.locator('#av').innerText(),'32');
    await page.locator('details').last().scrollIntoViewIfNeeded();
   }],
   ['trading-table-v1176.html',async()=>{
    await page.getByText('Fixture commander · 1 collectible cards').waitFor();
    await page.getByRole('button',{name:/Send gift/}).click();
    await page.getByRole('button',{name:'‹ Trading Table',exact:true}).click();
    await page.getByRole('button',{name:'Trade history',exact:true}).click();
   }]
  ]){
   const name=route.replace('.html','')+'-'+width+'x'+height;
   try{
    await page.goto(base+'/'+route);await page.evaluate(()=>document.fonts.ready);
    const r=await page.locator('main').evaluate(e=>({width:e.getBoundingClientRect().width,scroll:document.documentElement.scrollWidth-innerWidth}));
    assert.ok(r.width>=width*.87&&r.scroll<=1,JSON.stringify(r));
    await page.screenshot({path:resolve(out,name+'-top.png'),animations:'disabled'});
    await exercise();await page.screenshot({path:resolve(out,name+'-interaction.png'),animations:'disabled'});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    reports.push({name,...r});
   }catch(e){failures.push({name,error:String(e)});await page.screenshot({path:resolve(out,name+'-failure.png')}).catch(()=>{})}
  }
  await page.close()
 }
 writeFileSync(resolve(out,'report.json'),JSON.stringify({reports,failures},null,2));assert.deepEqual(failures,[]);
}finally{await browser.close();server.close()}
