import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preparationHp,preparationSummary,tableReadiness,rankedDeckNotice} from './battle-preparation-v1242.mjs';
const human=['Diamonds','Verd','Afton Down','Boffin'],all=[...human,'Alien Collective','Crystalline','Mimics','Predator'];
test('Career/Competitive summaries accurately describe all opponents and settings',()=>{
 for(const opponent of ['random',...all])for(const difficulty of ['recruit','veteran','overpowered'])for(const tier of ['scout','swarm','invasion','extinction'])for(const hp of [1,15,20,100]){
 const s=preparationSummary({opponent,difficulty,tier,hp});assert.equal(s.life,hp);assert.equal(s.practice,hp!==15);assert.equal(s.opponent,opponent==='random'?'Random faction':opponent);assert.equal(s.difficulty,opponent==='Alien Collective'?tier[0].toUpperCase()+tier.slice(1):({recruit:'Recruit',veteran:'Veteran',overpowered:'STRATOS'}[difficulty]));}
 assert.equal(preparationHp(''),15);assert.equal(preparationHp('invalid'),15);assert.equal(preparationHp(-2),1);assert.equal(preparationHp(101),100);
});
test('Tables: all capacities, ready active faction seats only, pending invitations do not gate',()=>{
 for(let capacity=2;capacity<=5;capacity++)for(let count=1;count<=capacity;count++){
 const seats=Array.from({length:count},(_,i)=>({active:true,ready:true,faction:all[i]}));
 for(let pending=0;pending<5;pending++){const v=tableReadiness(seats,capacity,pending);assert.equal(v.canStart,count>=2);assert.equal(v.empty,capacity-count);assert.equal(v.pending,pending)}
 for(const bad of [{ready:false},{active:false},{faction:null}])assert.equal(tableReadiness([{...seats[0],...bad},...seats.slice(1)],capacity).canStart,false);
 }
});
test('Warfare: human-only Ranked; Social and private eligibility unaffected by notices',()=>{for(const faction of all){assert.equal(rankedDeckNotice('social',faction,null,human),'');const msg=rankedDeckNotice('ranked',faction,'Diamonds',human);assert.equal(msg.includes('Selected Diamonds instead'),!human.includes(faction));}});
test('all preparation production routes use scoped stylesheet and keep existing battle controls',()=>{for(const file of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html','academy-v080.html'])assert.match(readFileSync(file,'utf8'),/battle-preparation-v1242\.css/);const css=readFileSync('battle-preparation-v1242.css','utf8');assert.doesNotMatch(css,/\.card\b|\.arena\b|\.hand\b/);assert.match(readFileSync('accounts-v070.html','utf8'),/id="new"/);assert.match(readFileSync('tables-lab.html','utf8'),/readiness\.canStart/);});
