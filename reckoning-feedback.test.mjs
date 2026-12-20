import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RECKONING} from './engine-v1109.mjs';
const html=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8');
test('browser loads matched core and engine revisions before module entry',()=>{
 for(const file of ['accounts-v070.html','multiplayer-v100.html']){
  const page=readFileSync(new URL(file,import.meta.url),'utf8');
  const m=page.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  assert.ok(m);assert.ok(m.index<page.indexOf('<script type="module">'));
  const imports=JSON.parse(m[1]).imports;
  const revision=imports['./suits-core.mjs']?.match(/^\.\/suits-core\.mjs\?v=(\d+)$/)?.[1];
  assert.ok(revision&&Number(revision)>=1172);
  assert.equal(imports['./engine-v1109.mjs'],'./engine-v1109.mjs?v='+revision);
 }
 assert.equal(RECKONING.resolution,'defender-sacrifice');
 assert.match(html,/Could not confirm /);
});
for(const [hit,reduce] of [[true,false],[false,false],[true,true]])test('Reckoning feedback '+(hit?'hit':'miss')+(reduce?' reduced motion':''),()=>{
 const code=html.slice(html.indexOf('function reckoningFeedback('),html.indexOf('function advanceFromCommand('));
 const els=new Map();
 for(const id of ['reckoning-dialog','reckoning-continue','reckoning-content','rk-hp','rk-hp-bar','hp-value-1','hp-bar-1'])els.set(id,{textContent:'',innerHTML:'',disabled:false,open:false,showModal(){this.open=true},close(){this.open=false}});
 let queue=[],ticks=0,done=0;
 const s={players:[{life:5,faction:'Afton Down'},{life:hit?11:15,faction:'Diamonds'}],cfg:{life:15}};
 const fn=new Function('$','s','epoch','motionAllowed','card','esc','label','displayFaction','teamClass','healthMeter','updateHealthMeter','performance','requestAnimationFrame',code+';return reckoningFeedback')(id=>els.get(id),s,1,()=>!reduce,()=>'<card/>',String,String,String,()=> 'enemy',()=>'<meter/>',(el,hp)=>{el.hp=hp},{now:()=>0},fn=>queue.push(fn));
 fn({side:0,hit,rank:hit?4:undefined,damage:hit?4:0},()=>done++);
 assert.equal(els.get('reckoning-dialog').open,true);
 assert.match(els.get('reckoning-content').innerHTML,hit?/SUCCESS/:/MISPLAY/);
 if(hit&&!reduce)assert.equal(els.get('reckoning-continue').disabled,true);
 while(queue.length)queue.shift()(ticks+=155);
 if(hit){assert.equal(Number(els.get('rk-hp').textContent),11);assert.equal(els.get('hp-bar-1').hp,11)}
 els.get('reckoning-continue').onclick();
 assert.equal(done,1);assert.equal(els.get('reckoning-dialog').open,false);
});
