// Browser-only layout/animation assertions. Run from repo root with playwright installed.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.SUITS_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const viewportList=[{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1180,height:820}];
await mkdir('qa-artifacts',{recursive:true});
let count=0;
try{
 for(const mode of ['solo','training','warfare','tables'])for(const viewport of viewportList){
  const page=await browser.newPage({viewport,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/scripts/clarity-visual-fixture.html?mode='+mode);
  await page.waitForFunction(()=>window.clarityFixture);
  const before=await page.locator('#field-0 .card').first().boundingBox();
  await page.locator('#seat-1 .clarity-faction-button').click();
  const bar=page.locator('.clarity-ribbon');
  await bar.waitFor({state:'visible'});
  await page.waitForTimeout(750);
  assert.match(await bar.innerText(),/consecutive/i);
  const geometry=await page.evaluate(()=>{
   const b=document.querySelector('.clarity-ribbon').getBoundingClientRect(),cards=[...document.querySelectorAll('#field-0 .card,#field-1 .card')].map(e=>e.getBoundingClientRect());
   return {clipped:b.left<0||b.right>innerWidth,overlap:cards.some(c=>b.left<c.right&&b.right>c.left&&b.top<c.bottom&&b.bottom>c.top)};
  });
  assert.deepEqual(geometry,{clipped:false,overlap:false},mode+' '+JSON.stringify(viewport));
  const after=await page.locator('#field-0 .card').first().boundingBox();
  assert.ok(Math.abs(before.width-after.width)<1,'card width changed on info reveal');
  assert.ok(Math.abs(before.height-after.height)<1,'card height changed on info reveal');
  await page.screenshot({path:'qa-artifacts/'+mode+'-'+viewport.width+'-intel.png',fullPage:true});
  await page.locator('.clarity-close').click();
  await page.evaluate(()=>window.clarityFixture.complete());
  const animations=await page.locator('.clarity-ribbon-inner').evaluate(e=>e.getAnimations().map(a=>a.effect.getKeyframes()));
  assert.ok(animations.some(k=>k.length===5&&k[0].clipPath.includes('34px')&&k.at(-1).clipPath.includes('0px')),'gray-square reveal animation absent');
  await page.waitForTimeout(750);
  assert.match(await bar.innerText(),/STRAIGHT \+7/);
  assert.equal(await page.locator('#seat-1 .v11-deployed b').innerText(),'25');
  assert.equal(await page.locator('#field-1 .clarity-earned').count(),3);
  await page.screenshot({path:'qa-artifacts/'+mode+'-'+viewport.width+'-bonus.png',fullPage:true});
  await page.evaluate(()=>window.clarityFixture.resolve());
  assert.match(await page.locator('.clarity-receipt').innerText(),/25/);
  assert.match(await page.locator('.clarity-receipt').innerText(),/YOU −1/);
  await page.screenshot({path:'qa-artifacts/'+mode+'-'+viewport.width+'-resolve.png',fullPage:true});
  assert.deepEqual(errors,[]);
  await page.close();count++;
 }
 const reduced=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await reduced.goto(base+'/scripts/clarity-visual-fixture.html');
 await reduced.waitForFunction(()=>window.clarityFixture);
 await reduced.evaluate(()=>window.clarityFixture.complete());
 assert.equal(await reduced.locator('.clarity-ribbon-inner').evaluate(e=>e.getAnimations().length),0);
 await reduced.close();
 console.log('PASS: '+count+' viewport/mode combinations, 60 screenshots, reduced-motion check.');
}finally{await browser.close()}
