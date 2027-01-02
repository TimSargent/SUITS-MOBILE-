import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {canonicalCard,printedRank} from './trading-table-v1176.mjs';
const engine=process.env.VISUAL_ENGINE||'chromium',out=resolve(process.env.VISUAL_OUTPUT||'trading-review',engine);
mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=resolve('.','.'+decodeURIComponent(u.pathname));if(!p.startsWith(resolve('.')+'/')||!existsSync(p)||!statSync(p).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(readFileSync(p))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--no-sandbox']}:{})});
const factions=[['Diamonds','DIA',13],['Verd','VERD',12],['Afton Down','AFTON',11],['Boffin','BOFFIN',1],['Alien Collective','ALIENCOLLECTIVE',8],['Crystalline','CRYSTALLINE',13]];
const card=([faction,prefix,pos],serial,foil=false)=>({faction,edition:1,serial,card_count:13,card_position:pos,owner_user_id:'fixture',card_id:prefix+'-01-'+String(serial).padStart(5,'0')+'-'+String(pos).padStart(2,'0'),foil_positions:foil?[pos]:[]});
const owned=factions.flatMap(f=>[card(f,2),card(f,3,true)]),remote=factions.map(f=>card(f,7,true));for(const c of [...owned,...remote])assert.ok(canonicalCard(c),c.card_id);
const offer=(id,kind,direction,offered,requested,status='pending')=>({id,kind,direction,offered,requested,status,sender:direction==='incoming'?'Commander Nova':'The Avador',recipient:direction==='incoming'?'The Avador':'Commander Nova',created_at:'2026-12-30T12:00:00Z',expires_at:'2027-01-06T12:00:00Z',resolved_at:status==='pending'?null:'2026-12-31T12:00:00Z'});
const initial=[offer('incoming-trade','trade','incoming',remote[3],owned[0]),offer('incoming-gift','gift','incoming',remote[4],null),offer('incoming-decline','gift','incoming',remote[5],null),offer('reserved','trade','outgoing',owned[1],remote[0])];
const history=[offer('past','trade','incoming',card(factions[1],1),card(factions[3],1),'completed')];
function fixture(){
 let cards=structuredClone(window.seed.owned),others=structuredClone(window.seed.remote),offers=structuredClone(window.seed.initial),history=structuredClone(window.seed.history);window.calls=[];
 return {collectibleCards:async()=>({uid:'fixture',cards}),tradeCardLegacy:async()=>({stats:{pvp:{matches:3,wins:2,losses:1,deployments:9},solo:{matches:6,wins:4,losses:2,deployments:14}},knownDeployments:23,currentOwner:"The Avador",provenance:[{kind:"issued",owner:"The Avador",at:"2026-12-01T12:00:00Z"}]}),tradingTable:async(action,p={})=>{
  if(action==='overview')return {me:'The Avador',players:['Commander Nova'],offers};
  if(action==='inventory')return {cards:others};
  if(action==='history')return {offers:history};
  window.calls.push({action,p});
  if(action==='create'){
   const offered=cards.find(c=>c.card_id===p.offered),requested=others.find(c=>c.card_id===p.requested)||null;
   if(!offered||p.kind==='trade'&&!requested||p.kind==='gift'&&p.requested)return {ok:false,message:'Invalid fixture offer'};
   offers.push({id:p.id,kind:p.kind,direction:'outgoing',offered,requested,status:'pending',sender:'The Avador',recipient:p.recipient,created_at:'2027-01-01T12:00:00Z',expires_at:'2027-01-08T12:00:00Z'});return {ok:true}
  }
  const o=offers.find(o=>o.id===p.id);if(!o||o.status!=='pending')return {ok:false};
  if(action==='accept'){if(o.direction!=='incoming')return {ok:false};cards=cards.filter(c=>c.card_id!==o.requested?.card_id);cards.push(o.offered);others=others.filter(c=>c.card_id!==o.offered.card_id);if(o.requested)others.push(o.requested)}
  o.status=action==='accept'?'completed':action==='decline'?'declined':'cancelled';o.resolved_at='2027-01-01T12:00:00Z';offers=offers.filter(x=>x!==o);history.unshift(o);return {ok:true};
 }}
}
const reports=[],failures=[];
try{
 for(const [width,height] of [[390,844],[320,568],[768,1024],[1440,900]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000,deviceScaleFactor:1,reducedMotion:'reduce'});page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(s=>window.seed=s,{owned,remote,initial,history});
  await page.route('**/*',async r=>{
   const url=r.request().url();if(!url.startsWith(base))return r.abort();
   if(new URL(url).pathname!='/trading-table-ui-v1176.mjs')return r.continue();
   const src=readFileSync('trading-table-ui-v1176.mjs','utf8'),anchor='api=accounts(localStorage,()=>{});';assert.ok(src.includes(anchor));
   return r.fulfill({contentType:'application/javascript',body:src.replace(anchor,'api=Object.assign(accounts(localStorage,()=>{}),('+fixture.toString()+')());')});
  });
  const names=[],snap=async name=>{await page.evaluate(()=>document.fonts.ready);await page.locator('img').evaluateAll(async imgs=>{await Promise.all(imgs.map(i=>i.decode().catch(()=>{})))});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+name);await page.screenshot({path:resolve(out,width+'x'+height+'-'+name+'.png'),fullPage:true,animations:'disabled'});names.push(name)};
  const click=name=>page.getByRole('button',{name,exact:true}).click(),heading=name=>page.getByRole('heading',{name,exact:true}).waitFor(),back=()=>click('‹ Trading Table'),choose=id=>click('Select '+id);
  try{
   await page.goto(base+'/trading-table-v1176.html');await page.getByText('The Avador · 12 collectible cards').waitFor();
   assert.equal(await page.locator('.trade-entry').count(),3);assert.equal(await page.locator('#refresh').isVisible(),false);assert.equal(await page.locator('.tab-count').innerText(),'3');
   await snap('01-landing');await page.getByRole('button',{name:/Propose trade/}).click();await snap('02-recipient');
   await page.getByLabel('Commander',{exact:true}).selectOption('Commander Nova');await page.getByRole('button',{name:'Select card',exact:false}).last().waitFor();await page.waitForFunction(()=>!document.querySelectorAll('.slot-button')[1].disabled);
   await snap('03-select-slots');await page.locator('.slot-button').first().click();await heading('SELECT CARD');assert.equal(await page.locator('.picker-card').count(),12);
   for(const f of factions)assert.ok(await page.locator('.trade-picker-grid').getByText(f[0],{exact:false}).count()>0);
   assert.ok(await page.getByRole('button',{name:'Reserved '+owned[1].card_id}).isDisabled());await snap('04-all-factions-picker');
   await page.getByLabel('Finish',{exact:true}).selectOption('foil');assert.ok(await page.locator('.picker-card').count()>=3);await snap('05-foil-filter');
   await page.getByLabel('Finish',{exact:true}).selectOption('');await page.getByLabel('Faction',{exact:true}).selectOption('Boffin');assert.equal(await page.locator('.picker-card').count(),2);
   await page.getByLabel('Search cards').fill(owned[6].card_id);assert.equal(await page.locator('.picker-card').count(),1);
   await page.locator('.picker-card .card').click();await page.locator('#trade-inspect[open]').waitFor();await snap('06-card-inspection');await page.locator('#inspect-details summary').click();await snap('07-card-legacy');await click('Close card details');
   await choose(owned[6].card_id);await page.locator('.slot-button').click();await snap('08-opponent-collection');await choose(remote[1].card_id);await snap('09-trade-selection');
   await click('Review trade');await page.locator('#trade-confirm[open]').waitFor();assert.equal(await page.locator('#confirm-cards .card').count(),2);await snap('10-review-trade');
   await click('Cancel');assert.equal(await page.evaluate(()=>window.calls.length),0);await click('Review trade');await click('Send offer');await heading('MY OFFERS');assert.ok(await page.locator('.compact-offer .offer-summary').first().isVisible());await snap('11-offers');
   assert.deepEqual(await page.evaluate(()=>window.calls[0].p.offered),owned[6].card_id);assert.deepEqual(await page.evaluate(()=>window.calls[0].p.requested),remote[1].card_id);
   await click('Review offer reserved');await snap('12-sent-offer');await click('Cancel offer');await page.locator('#confirm-yes').click();await heading('MY OFFERS');
   await click('Review offer incoming-trade');await snap('13-incoming-trade');await click('Accept');await snap('14-accept-confirmation');await page.locator('#confirm-yes').click();await heading('TRANSFER COMPLETE');await snap('15-trade-complete');await click('Return to Trading Table');
   await page.getByRole('button',{name:/Send gift/}).click();await page.getByLabel('Commander',{exact:true}).selectOption('Commander Nova');await page.locator('.slot-button').click();await choose(owned[2].card_id);await snap('16-gift-selection');await click('Review gift');assert.equal(await page.locator('#confirm-cards .card').count(),1);await snap('17-review-gift');await click('Send offer');await heading('MY OFFERS');
   assert.equal(await page.evaluate(()=>window.calls.find(c=>c.action==='create'&&c.p.kind==='gift').p.requested),null);
   await click('Review offer incoming-gift');await snap('18-incoming-gift');await click('Accept');await page.locator('#confirm-yes').click();await heading('TRANSFER COMPLETE');await snap('19-gift-complete');await click('Return to Trading Table');
   await page.getByRole('button',{name:/My offers/}).click();await click('Review offer incoming-decline');await click('Decline');await page.locator('#confirm-yes').click();await heading('MY OFFERS');await back();await click('Trade history');await page.locator('details.offer-row').first().waitFor();assert.ok(await page.locator('details.offer-row .offer-summary').first().isVisible());await snap('20-history');await page.locator('details.offer-row summary').first().click();await snap('21-history-expanded');
   assert.deepEqual(errors,[]);reports.push({width,height,screenshots:names,mutations:await page.evaluate(()=>window.calls.map(c=>c.action))});
  }catch(e){failures.push({width,height,error:String(e),errors});await page.screenshot({path:resolve(out,width+'x'+height+'-failure.png'),fullPage:true}).catch(()=>{})}
  await page.close()
 }
 writeFileSync(resolve(out,'report.json'),JSON.stringify({reports,failures},null,2));assert.deepEqual(failures,[]);
}finally{await browser.close();server.close()}
