import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import * as core from './suits-core.mjs';
import {cpPrice} from './cp-economy-v1122.mjs';
import {SYSTEMS_SABOTAGE} from './systems-sabotage-v1102.mjs';

// Isolate the production Recon markup and styles from account/network startup.
const source=readFileSync('accounts-v070.html','utf8');
const start=source.indexOf('function reconFooter(){');
const end=source.indexOf('const soloClock=createPhaseClock()',start);
assert.ok(start>=0&&end>start);
assert.ok(source.includes('body=paired+\'<div class="prepare-scroll recon-scroll">\'+reconPanel(a,b)+\'</div>\'+reconFooter()'));
assert.ok(source.includes("applyRecon(s,0,reconOwn,reconEnemy,cmd==='recon-sabotage')"));
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const card=(r,f,action,mark='')=>'<button class="card '+esc(mark)+'" '+(action?'data-action="'+esc(action)+'"':'disabled')+'><span class="corner">'+esc(core.label(r))+'</span><span class="pip">'+esc(core.label(r))+'</span></button>';
const markup=new Function('s','reconEnemy','reconOwn','reconEnemySlot','reconOwnSlot','advisor','aiMark','canArmSabotage','nextRecon','canUseSecondChance','label','esc','card','cpPrice','SYSTEMS_SABOTAGE',source.slice(start,end)+';return {panel:reconPanel(...s.players),dock:reconFooter()};');
function fixture(cp=3,abilities=['advanced','systems-sabotage']){
 const s=core.start(['Boffin',core.ALIEN],{...core.standardRules(),life:100,deckAbilities:[abilities,null]},()=>.4);
 s.phase='prepare';s.round=3;s.leader=s.turn=0;s.players[0].ability='advanced';s.players[0].reconPending=true;s.players[0].cp=cp;
 s.players[0].hand=[3,2,7,12,5];s.players[1].hand=[core.DEMON,core.DEMON,core.DEMON,core.QUEEN,core.DRONE];
 return s;
}
function render(s,own=2,enemy=core.QUEEN,advice=true){
 return markup(s,enemy,own,s.players[1].hand.indexOf(enemy),s.players[0].hand.indexOf(own),{enabled:advice},'STRATOS',core.canArmSabotage,core.nextRecon,core.canUseSecondChance,core.label,esc,card,cpPrice,SYSTEMS_SABOTAGE);
}
for(const [s,own,enemy,eligible] of [[fixture(),2,core.QUEEN,true],[fixture(1),2,core.QUEEN,false],[fixture(3,['advanced']),2,core.QUEEN,false],[fixture(),3,core.QUEEN,false]]){
 const {panel,dock}=render(s,own,enemy);
 assert.ok(!panel.includes('data-action="recon-confirm"'));
 assert.ok(dock.includes('data-action="recon-confirm"'));
 assert.equal(dock.includes('data-action="recon-sabotage"'),eligible);
}
assert.equal(render(fixture(),null).dock,'');
assert.equal(render(fixture(),2,null).dock,'');
assert.ok(render(fixture(),2,core.QUEEN,false).dock.includes('Systems Sabotage'));

// Rule regression: standard Recon costs no extra CP, while Sabotage costs exactly
// two extra CP and actually removes an enemy battlefield card before scoring.
const plain=fixture();
assert.ok(core.applyRecon(plain,0,2,core.QUEEN,false));
assert.equal(plain.players[0].cp,3);assert.ok(!plain.players[0].sabotageArmed);
const armed=fixture();
assert.ok(core.applyRecon(armed,0,2,core.QUEEN,true));
assert.equal(armed.players[0].cp,1);assert.ok(armed.players[0].sabotageArmed);
delete armed.discardReaction;assert.ok(core.ready(armed,()=>.4));
for(let n=0;n<20&&!armed.sabotagePending&&armed.phase==='play';n++){
 const p=armed.players[armed.turn],r=p.hand.find(r=>core.canDeployRank(p,r));
 assert.ok(core.play(armed,armed.turn,r,()=>.4));
}
assert.deepEqual(armed.sabotagePending,{actor:0,target:1});assert.equal(armed.result,null);
const before=armed.players[1].played.length;
assert.ok(core.chooseSabotageDiscard(armed,1,core.sabotageSlots(armed,1)[0]));
assert.equal(armed.players[1].played.length,before-1);assert.equal(armed.phase,'resolve');
console.log('PASS: Recon eligibility, confirmation markup, CP costs, and pre-score battlefield sacrifice');
if(process.argv.includes('--rules-only'))process.exit(0);
const {chromium,webkit}=await import('playwright');

const head=source.slice(source.indexOf('<head>')+6,source.indexOf('</head>')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const top='<div class="row"><small>CAREER · All abilities</small></div><div class="row"><b>ROUND 3 / 5</b></div><div class="phase-tracker">'+['Command','Draw','Prepare','Combat','Resolve'].map(t=>'<div class="phase-step"><i></i>'+t+'</div>').join('')+'</div><div style="display:flex;justify-content:flex-end"><button class="stratos-inline-toggle">STRATOS · ON</button></div><div class="shared-phase-clock"><small>PREPARE</small><strong>00:37</strong></div>';
const stat=(title,cp)=>'<div class="panel stat"><small>'+title+'</small><div class="v11-hud-head"><div><b>'+title+'</b><div class="muted">Commander · Unranked</div></div><small>DEPLOYED 0</small></div><div class="row"><span class="hp">13 <small>/ 15 HP</small></span><span class="cp-value">'+cp+' <small>CP</small></span></div><div class="bar"><i style="width:86%"></i></div><div class="economy"><span>HAND 5</span><span>DECK 2</span><span>DISCARD 6</span></div><div class="abilities">Advanced Recon</div></div>';
const content=(s,own=2,enemy=core.QUEEN)=>{const {panel,dock}=render(s,own,enemy);return top+'<div class="stats compact-stats">'+stat('Alien Collective',10)+stat('Boffin',s.players[0].cp)+'</div><div class="prepare-scroll recon-scroll">'+panel+'</div>'+dock};
const server=createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><html lang="en" class="suits-stencil"><head>'+head+'</head><body class="suits-v11" data-screen="prepare" style="--accent:#4aaee5"><main><div class="row"><h1>SUITS</h1><button>Home</button></div><div id="game">'+content(fixture())+'</div></main></body></html>')}
 const path=resolve('.','.'+decodeURIComponent(pathname));
 if(!path.startsWith(resolve('.')+'/')||!existsSync(path)||!statSync(path).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'.css':'text/css','.ttf':'font/ttf','.svg':'image/svg+xml'})[extname(path)]||'application/octet-stream');res.end(readFileSync(path));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 const engine=process.env.VISUAL_ENGINE==='webkit'?webkit:chromium;
 browser=await engine.launch({headless:true,...(engine===chromium?{args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',isMobile:true,hasTouch:true});
 const base='http://127.0.0.1:'+server.address().port;
 await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 await page.goto(base);await page.evaluate(()=>document.fonts.ready);
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]]){
  await page.setViewportSize({width,height});
  await page.locator('#game').evaluate((e,h)=>e.innerHTML=h,content(fixture()));
  for(const pos of [0,9999]){
   await page.locator('.recon-scroll').evaluate((e,p)=>e.scrollTop=p,pos);
   const layout=await page.evaluate(()=>{
    const game=document.querySelector('#game'),scroll=document.querySelector('.recon-scroll'),dock=document.querySelector('.recon-action-dock'),buttons=[...dock.querySelectorAll('button')],g=game.getBoundingClientRect(),d=dock.getBoundingClientRect(),r=scroll.getBoundingClientRect();
    return {outside:!scroll.contains(dock)&&dock.parentElement===game,inside:d.top>=g.top-.5&&d.bottom<=Math.min(g.bottom,innerHeight)+.5,clear:r.bottom<=d.top+.5,tappable:buttons.every(b=>{const a=b.getBoundingClientRect();return a.height>=44&&a.width>0&&b.contains(document.elementFromPoint(a.left+a.width/2,a.top+a.height/2))}),rect:[d.top,d.bottom,g.bottom,r.height]};
   });
   assert.ok(layout.outside&&layout.inside&&layout.clear&&layout.tappable,JSON.stringify({width,height,pos,layout}));
  }
  for(const action of ['recon-confirm','recon-sabotage']){
   const state=fixture();await page.locator('#game').evaluate((e,h)=>{e.innerHTML=h;e.onclick=ev=>{e.dataset.action=ev.target.closest('button')?.dataset.action??''}},content(state));
   await page.locator('[data-action="'+action+'"]').click();assert.equal(await page.locator('#game').getAttribute('data-action'),action);
   assert.ok(core.applyRecon(state,0,2,core.QUEEN,action==='recon-sabotage'));assert.equal(state.players[0].cp,action==='recon-sabotage'?1:3);
  }
  console.log('PASS: Recon/Sabotage confirmation dock and both choices at '+width+'×'+height);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('#game').evaluate((e,h)=>e.innerHTML=h,content(fixture()));
 if(process.env.VISUAL_OUTPUT)await page.screenshot({path:process.env.VISUAL_OUTPUT});
}finally{await browser?.close();server.close()}
