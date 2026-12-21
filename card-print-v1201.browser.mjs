import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium,webkit} from 'playwright';
import {rankForCard,collectibleIdentity} from './diamonds-collector-v1165.mjs';
import {serializedCardMarkup} from './collection-base-decks-v1188.mjs';
const root=process.cwd();
const types={'.css':'text/css','.mjs':'text/javascript','.html':'text/html','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf'};
const factions=['Diamonds','Afton Down','Boffin','Verd','Alien Collective','Crystalline'];
const owned=(faction,i,serial=9,variant='standard')=>{
 const c={faction,edition:1,serial,card_position:i,owner_user_id:'fixture',card_count:13,foil_positions:[],art_variant:variant};
 return {...c,card_id:collectibleIdentity(rankForCard(c),c).cardId};
};
const markup=c=>serializedCardMarkup(rankForCard(c),c.faction,'inspect','',c);
const decks=factions.map(f=>Array.from({length:13},(_,i)=>owned(f,i+1)));
const cards=decks.flatMap(d=>d);
const example=decks.map((d,i)=>d[i===4?0:12]).concat(owned('Verd',13,1,'joshua-relic'));
const html='<!doctype html><html class="suits-stencil"><head><meta charset="utf-8">'+['suits-stencil-v1033.css','battle-ui-v1029.css','diamonds-collector-v1165.css','collective-cards-v1199.css','crystalline-cards-v1191.css','card-inspector-v1167.css'].map(f=>'<link rel="stylesheet" href="/'+f+'">').join('')+'<style>body{margin:12px;background:#151719}.sample{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}.sample .card{width:var(--w);height:calc(var(--w)*1.42857);padding:0;opacity:1!important}.all{display:flex;flex-wrap:wrap;gap:6px}.all .card{width:90px;height:129px}</style></head><body>'+[180,90,62].map(w=>'<div class="sample" style="--w:'+w+'px">'+example.map(markup).join('')+'</div>').join('')+'<div class="all">'+cards.map(markup).join('')+'</div></body></html>';
const server=createServer((req,res)=>{
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
 const p=resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));if(!p.startsWith(root+'/')||!existsSync(p)){res.statusCode=404;return res.end()}
 res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(readFileSync(p));
}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));const port=server.address().port;
mkdirSync('artifacts/card-print-v1201',{recursive:true});
try{
 for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch({headless:true});
 try{
 const p=await b.newPage({viewport:{width:1360,height:850},deviceScaleFactor:1});
 await p.goto('http://127.0.0.1:'+port+'/');await p.evaluate(()=>document.fonts.ready);
 await p.waitForFunction(()=>[...document.querySelectorAll('img')].every(n=>n.complete&&n.naturalWidth>0));
 for(const group of await p.locator('.sample,.all').all()){
 const metrics=await group.locator('.card').evaluateAll(cs=>cs.map(c=>{
  const top=c.querySelector('.suits-print-top'),bottom=c.querySelector('.suits-print-bottom'),rank=top.querySelector('.suits-print-value'),s=c.querySelector('.collector-serial'),foot=c.querySelector('.suits-print-footer'),r=c.getBoundingClientRect(),t=top.getBoundingClientRect(),bt=bottom.getBoundingClientRect(),f=foot.getBoundingClientRect();
  return {rank:parseFloat(getComputedStyle(rank).fontSize)/r.width,serial:parseFloat(getComputedStyle(s).fontSize)/r.width,x:(t.left-r.left)/r.width,y:(t.top-r.top)/r.height,bx:(r.right-bt.right)/r.width,by:(r.bottom-bt.bottom)/r.height,font:getComputedStyle(rank).fontFamily,mirror:getComputedStyle(bottom).transform,footInside:f.left>=r.left&&f.right<=r.right,footerOverlap:foot.lastElementChild.getBoundingClientRect().right>bt.left+1};
 }));
 for(const m of metrics){assert.ok(Math.abs(m.rank-.126)<.006,JSON.stringify(m));assert.ok(Math.abs(m.serial-.035)<.004);assert.ok(Math.abs(m.x-m.bx)<.01&&Math.abs(m.y-m.by)<.01);assert.ok(m.font.includes('Suits Stencil'));assert.equal(m.mirror,'matrix(-1, 0, 0, -1, 0, 0)');assert.ok(m.footInside&&!m.footerOverlap,JSON.stringify(m))}
 }
 await p.screenshot({path:'artifacts/card-print-v1201/'+name+'.png'});console.log(name+': all 78 cards and three scales passed');
 }finally{await b.close()}
 }
}finally{server.close()}
