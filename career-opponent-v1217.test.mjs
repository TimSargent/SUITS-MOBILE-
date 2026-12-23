import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chooseCareerOpponent,careerReplayLabel} from './career-default-v1075.mjs';
import {soloRandomPool} from './solo-ai-v1043.mjs';
import {ALIEN,factions} from './engine-v1043.mjs';
import {CRYSTALLINE} from './new-races-v1109.mjs';
const released=[...factions,ALIEN,CRYSTALLINE];
test('Random Career repeat never immediately repeats the last opponent for any faction',()=>{
 for(const faction of released){
  const pool=[...new Set([...soloRandomPool(faction),CRYSTALLINE])].filter(f=>f!==faction);
  assert.ok(pool.length>1);
  for(const previous of pool){
   const results=pool.filter(f=>f!==previous);
   for(let i=0;i<results.length;i++)assert.equal(chooseCareerOpponent('random',pool,previous,()=>(i+0.5)/results.length),results[i]);
  }
 }
});
test('First random match includes all eligible factions; fixed opponent stays fixed',()=>{
 for(let i=0;i<released.length;i++)assert.equal(chooseCareerOpponent('random',released,null,()=>(i+.5)/released.length),released[i]);
 for(const faction of released)assert.equal(chooseCareerOpponent(faction,released,faction,()=>{throw new Error('Fixed selection must not roll')}),faction);
 assert.equal(careerReplayLabel('random'),'Next opponent');
 assert.equal(careerReplayLabel('Verd'),'Rematch');
});
test('Handles shrinking pools and legacy opponent without excluding valid choices',()=>{
 assert.equal(chooseCareerOpponent('random',['Verd'],'Verd',()=>0),'Verd');
 assert.equal(chooseCareerOpponent('random',['Verd','Verd','Boffin'],'Verd',()=>0),'Boffin');
 assert.equal(chooseCareerOpponent('random',['Verd','Boffin'],'Unreleased',()=>.9),'Boffin');
 assert.throws(()=>chooseCareerOpponent('random',[],null,()=>0),/No eligible/);
});
test('Career end screen uses a common next-match action for win, loss, and draw',()=>{
 const html=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8');
 assert.match(html,/chooseCareerOpponent\(chosen,pool,repeat\?s\?\.players\?\.\[1\]\?\.faction:null\)/);
 assert.match(html,/if\(cmd==='new'\)\{fresh\(true\);return\}/);
 assert.match(html,/careerReplayLabel\(\$\('e'\)\.value\)/);
 assert.match(html,/f!==playerFaction&&f!==PREDATOR&&f!==MIMICS/);
});
