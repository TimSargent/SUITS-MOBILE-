// Browser-only layout/animation assertions. Run from repo root with playwright installed.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.SUITS_QA_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const viewportList=[{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1180,height:820}];
await mkdir('qa-artifacts',{recursive:true});
let count=0;
async function assertReveal(page,selector){
 const reveal=await page.locator(selector).evaluate(e=>{
  const height=Math.round(e.getBoundingClientRect().height);
  const a=e.getAnimations().find(x=>x.effect.getKeyframes().length===13);
  if(!a)return {height,frames:[],duration:0,samples:[]};
  const frames=a.effect.getKeyframes(),duration=a.effect.getTiming().duration;
  // Sample the actual Chromium animation at intermediate fades, held beats and during extension, without adding game delays.
  a.pause();
  const samples=[50,145,250,365,500,620,720,840,960,1075,1190,1450].map(t=>{
   a.currentTime=t;const c=getComputedStyle(e);return {color:c.backgroundColor,clip:c.clipPath};
  });
  for(const animation of e.getAnimations({subtree:true}))animation.finish();
  return {height,frames,duration,samples};
 });
 const size=Math.min(34,Math.max(1,reveal.height)),k=reveal.frames;
 assert.ok(reveal.duration===1600&&k.length===13&&k[0].clipPath.includes(size+'px')&&k.at(-1).clipPath.includes('0px'),'shared gray-square reveal absent: '+selector);
 const [initial,fadeIn1,first,fadeOut1,gap,fadeIn2,second,fadeOut2,quiet,ignition,faction,expanding]=reveal.samples;
 assert.equal(first.color,second.color,'each pulse reaches the same gentle gray glow');
 assert.equal(initial.color,gap.color,'a quiet gap separates the pulses');
 assert.equal(initial.color,quiet.color,'second pulse returns to gray before faction ignition');
 assert.notEqual(first.color,gap.color,'pulses must be visibly distinct');
 for(const phase of [fadeIn1,fadeOut1,fadeIn2,fadeOut2]){
  assert.notEqual(phase.color,initial.color,'fade must interpolate rather than snap from gray');
  assert.notEqual(phase.color,first.color,'fade must interpolate rather than snap to the glow');
 }
 assert.notEqual(faction.color,first.color,'faction ignition must be distinct from the neutral pulses');
 assert.notEqual(ignition.color,quiet.color,'faction ignition fades in');
 assert.notEqual(ignition.color,faction.color,'faction ignition must interpolate to full color');
 assert.ok(reveal.samples.slice(0,-1).every(x=>x.clip===initial.clip),'square must stay compact through the pulses and ignition');
 assert.notEqual(expanding.clip,initial.clip,'extension must begin only after the faction-colored hold');
}

try{
 for(const mode of ['solo','training','warfare','tables','tables-ffa'])for(const viewport of viewportList){
  const page=await browser.newPage({viewport,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/scripts/clarity-visual-fixture.html?mode='+mode);
  await page.waitForFunction(()=>window.clarityFixture);
  const glyphs=await page.locator('.clarity-info').evaluateAll(ns=>ns.map(n=>({text:n.textContent,hidden:n.getAttribute('aria-hidden'),glyph:getComputedStyle(n,'::before').content})));
  assert.ok(glyphs.length>=2&&glyphs.every(g=>g.text===''&&g.hidden==='true'&&g.glyph==='"i"'),'information marker must not append to player name');
  const before=await page.locator('#field-0 .card').first().boundingBox();
  await page.locator('#seat-1 .clarity-faction-button').click();
  const bar=page.locator('.clarity-ribbon');
  await bar.waitFor({state:'visible'});
  await assertReveal(page,'.clarity-ribbon-inner');
  await page.waitForTimeout(50);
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
  await assertReveal(page,'.clarity-ribbon-inner');
  await page.waitForTimeout(50);
  assert.match(await bar.innerText(),/STRAIGHT \+7/);
  assert.equal(await page.locator('#seat-1 .v11-deployed b').innerText(),'25');
  assert.equal(await page.locator('#field-1 .clarity-earned').count(),3);
  await page.screenshot({path:'qa-artifacts/'+mode+'-'+viewport.width+'-bonus.png',fullPage:true});
  await page.evaluate(()=>window.clarityFixture.resolve());
  await assertReveal(page,'.clarity-receipt');
  const receipt=page.locator('.clarity-receipt');
  assert.match(await receipt.innerText(),mode==='tables-ffa'?/YOUR ROUND RESULT/:/25/);
  assert.match(await receipt.innerText(),/YOU −1/);
  await page.waitForTimeout(50);
  const stored=await receipt.elementHandle();
  await page.evaluate(()=>window.clarityFixture.repaint());
  assert.equal(await receipt.evaluate((e,old)=>e===old,stored),true,'a repaint must reuse the receipt');
  assert.equal(await receipt.isVisible(),true,'receipt must stay visible on unchanged snapshots');
  assert.equal(await receipt.evaluate(e=>e.getAnimations().length),0,'receipt must not replay on unchanged snapshots');
  const finalGeometry=await page.evaluate(()=>{
   const r=document.querySelector('.clarity-receipt').getBoundingClientRect();
   const cards=[...document.querySelectorAll('#field-0 .card,#field-1 .card')].map(e=>e.getBoundingClientRect());
   return {clipped:r.left<0||r.right>innerWidth,overlap:cards.some(c=>r.left<c.right&&r.right>c.left&&r.top<c.bottom&&r.bottom>c.top)};
  });
  assert.deepEqual(finalGeometry,{clipped:false,overlap:false},'receipt geometry '+mode+' '+JSON.stringify(viewport));
  await page.screenshot({path:'qa-artifacts/'+mode+'-'+viewport.width+'-resolve.png',fullPage:true});
  assert.deepEqual(errors,[]);
  await page.close();count++;
 }
 const reduced=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await reduced.goto(base+'/scripts/clarity-visual-fixture.html');
 await reduced.waitForFunction(()=>window.clarityFixture);
 await reduced.locator('#seat-1 .clarity-faction-button').click();
 assert.equal(await reduced.locator('.clarity-ribbon-inner').evaluate(e=>e.getAnimations().length),0);
 await reduced.locator('.clarity-close').click();
 await reduced.evaluate(()=>window.clarityFixture.complete());
 assert.equal(await reduced.locator('.clarity-ribbon-inner').evaluate(e=>e.getAnimations().length),0);
 await reduced.evaluate(()=>window.clarityFixture.resolve());
 assert.equal(await reduced.locator('.clarity-receipt').evaluate(e=>e.getAnimations().length),0);
 await reduced.close();
 console.log('PASS: '+count+' viewport/mode combinations, 75 screenshots, all three reveal states, smooth pulse timing, no-repeat and reduced-motion checks.');
}finally{await browser.close()}
