import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
const html=await readFile('dev-room.html','utf8');
const panel=html.match(/<section id="audience"[\s\S]*?<\/section>/)[0];
const fixture={asOf:new Date().toISOString(),trackingSince:'2026-12-30T20:00:00Z',uniqueBrowsers:12,newBrowsers:10,returningBrowsers:2,classifiedBrowsers:9,totalRegistrations:6,totalVerified:5,totalActivated:3,linkedAccounts:4,funnel:{visitors:8,registrations:4,verified:3,activated:2},classification:[{classification:'likely_human',visitors:8,new_visitors:6},{classification:'suspected_automation',visitors:1,new_visitors:1},{classification:'internal',visitors:1,new_visitors:1},{classification:'unknown',visitors:2,new_visitors:2}],sources:[{source:'instagram',visitors:5,registrations:3,activated:2},{source:'direct_unknown',visitors:3,registrations:1,activated:0}],geography:[{country:'US',region:'California',city:'Fresno',visitors:5},{country:'Unknown',region:'Unknown',city:'Unknown',visitors:3}],retention:[{horizon:1,eligible:10,returned:4},{horizon:7,eligible:5,returned:1},{horizon:30,eligible:0,returned:0}]};
const js=`import {installAudience} from './dev-room-audience-v1241.mjs'; let fail=false; const d=${JSON.stringify(fixture)}; window.fixtureFail=()=>{fail=true}; const api={audienceStats:async days=>{if(fail)throw Error('offline');return days===1?{...d,uniqueBrowsers:0,newBrowsers:0,returningBrowsers:0,classifiedBrowsers:0,totalRegistrations:0,totalVerified:0,totalActivated:0,linkedAccounts:0,funnel:{},classification:[],sources:[],geography:[],retention:[]}:d}}; const a=installAudience({getApi:()=>api,isOpen:()=>true});a.load();`;
const server=createServer(async(req,res)=>{try{let p=new URL(req.url,'http://localhost').pathname;if(p==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/dev-room-v1039.css"><link rel="stylesheet" href="/dev-room-audience-v1241.css"></head><body><main>'+panel+'</main><script type="module" src="/fixture.mjs"></script></body></html>');return}if(p==='/fixture.mjs'){res.setHeader('Content-Type','text/javascript');res.end(js);return}if(!/^\/[\w.-]+\.(css|mjs|woff2)$/.test(p)){res.statusCode=404;res.end();return}res.setHeader('Content-Type',p.endsWith('.css')?'text/css':p.endsWith('.woff2')?'font/woff2':'text/javascript');res.end(await readFile('.'+p));}catch{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
await mkdir('audience-qa',{recursive:true});
try{
 for(const name of (process.env.BROWSERS||'chromium').split(',')){
 const b=await ({chromium,webkit}[name]).launch(name==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{for(const width of [320,390,768,1440]){
 const page=await b.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.getByText('Updated ',{exact:false}).waitFor();
 assert.equal(await page.locator('#audience-unique').textContent(),'12');assert.match(await page.locator('#audience-funnel').textContent(),/25.0%/);assert.match(await page.locator('#audience-retention').textContent(),/40.0%/);assert.match(await page.locator('#audience-geo').textContent(),/Fresno/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'viewport overflow '+width);await page.screenshot({path:'audience-qa/'+name+'-'+width+'.png',fullPage:true});
 await page.locator('#audience-window').selectOption('1');await page.getByText('Updated ',{exact:false}).waitFor();assert.equal(await page.locator('#audience-unique').textContent(),'0');assert.match(await page.locator('#audience-sources').textContent(),/No recorded data/);
 await page.evaluate(()=>window.fixtureFail());await page.locator('#audience-refresh').click();await page.getByText('Unable to refresh',{exact:false}).waitFor();assert.deepEqual(errors,[]);await page.close();console.log(name,width,'passed');
 }}finally{await b.close()}
 }
}finally{server.close()}
