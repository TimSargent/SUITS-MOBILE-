import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync} from 'node:fs';
import {raceCard,crystallineArtwork,crystallineMorphFrom,crystallineGrowthAtlas,animateCrystallineGrowth} from './crystalline-cards-v1191.mjs';
import {raceCard as original} from './race-card-v1112.mjs';
import {CRYSTAL_DECK,crystal,specialValue,growth,M4,M8,M10,M12} from './new-races-v1109.mjs';
import {collectionRows,collectionCardMarkup} from './collection-base-decks-v1188.mjs';
test('four evolution tiers follow the displayed rank while preserving the base card, action and growth',()=>{
 assert.deepEqual(Object.entries(CRYSTAL_DECK.reduce((m,r)=>(m[specialValue(r)]=(m[specialValue(r)]||0)+1,m),{})),[['7',6],['8',5],['10',1],['12',1]]);
 const forms={7:[7,8,10,12],8:[8,10,12,12],10:[10,12,12,12],12:[12,12,12,12]};
 for(const base of [7,8,10,12])for(let stage=0;stage<4;stage++){
  const rank=crystal(base,stage),art=crystallineArtwork(rank),markup=raceCard(rank,'play:'+rank,'selected');
  assert.equal(art.base,base);assert.equal(art.form,forms[base][stage]);
  assert.ok(art.standard.endsWith('/'+art.form+'.webp'));assert.ok(art.foil.endsWith('/'+art.form+'-foil.webp'));assert.ok(art.animated.endsWith('/'+art.form+'-animated.webp'));
  assert.ok(markup.includes('src="'+art.standard+'"'));assert.ok(markup.includes('data-crystal-foil="'+art.foil+'"'));assert.ok(markup.includes('data-crystal-animated="'+art.animated+'"'));assert.match(markup,new RegExp('data-action="play:'+rank+'"'));
  assert.match(markup,new RegExp('suits-print-top"><span class="suits-print-value">'+specialValue(rank)+'<'));assert.match(markup,new RegExp('suits-print-bottom"><span class="suits-print-value">'+specialValue(rank)+'<'));
  if(growth(rank))assert.ok(markup.includes('GROWTH +'+growth(rank)));
  for(const asset of [art.standard,art.foil,art.animated])assert.ok(existsSync(asset),asset);
  assert.doesNotMatch(markup,/data-collector-id|data-deck-serial|00001/);
 }
 for(const rank of [M4,M8,M10,M12,crystal(4),crystal(6)])assert.equal(raceCard(rank),original(rank));
});
test('catalogue keeps all 13 slots, separate from actual inventory, with no spoofed serials',()=>{
 const rows=collectionRows([]).filter(r=>r.faction==='Crystalline');
 assert.equal(rows.length,13);assert.equal(rows.every(r=>r.kind==='base'&&r.finish==='standard'),true);
 for(const r of rows){const m=collectionCardMarkup(r);assert.ok(m.includes('suits-print-position">'+String(r.position).padStart(2,'0')+'/13'));assert.doesNotMatch(m,/data-collector-id|data-deck-serial/)}
});
test('every active mode uses the shared Crystalline renderer and CSS; foil only in inspector',()=>{
 for(const path of ['accounts-v070.html','multiplayer-v100.html','tables-battlefield.mjs','collection-base-decks-v1188.mjs'])assert.match(readFileSync(path,'utf8'),/crystalline-cards-v1191\.mjs\?v=1201/);
 for(const path of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html','collection-v1165.html'])assert.match(readFileSync(path,'utf8'),/crystalline-cards-v1191\.css/);
 const inspector=readFileSync('card-inspector-v1167.mjs','utf8');
 assert.match(inspector,/Preview foil/);assert.match(inspector,/surfaceMotion\(\)\?art\.animated:art\.foil/);assert.match(inspector,/setCrystalFoil\(false\)/);
});

test('morph begins at each actual evolution threshold, not at MAX GROWTH or on an initial card',()=>{
 const expected={7:[null,7,8,10],8:[null,8,10,null],10:[null,10,null,null],12:[null,null,null,null]};
 for(const base of [7,8,10,12])for(let stage=0;stage<4;stage++){
  const from=crystallineMorphFrom(crystal(base,stage)),form=expected[base][stage];
  assert.equal(from,form===null?null:'./assets/crystalline-first-edition-v1191/'+form+'.webp');
 }
});
test('growth animation marks duplicate cards separately, resumes on rerender, and does not replay for reduced motion',()=>{
 const node=()=>({children:[],style:{setProperty(k,v){this[k]=v}},setAttribute(){},append(n){this.children.push(n)},querySelector(){return this.children.find(c=>c.className==='crystal-morph-layer')??null},remove(){}});
 const makeCard=rank=>{const face=node();return {face,dataset:{crystalRank:String(rank)},ownerDocument:{createElement:node},querySelector:()=>face}};
 const root={},cards=[makeCard(crystal(8,1)),makeCard(crystal(8,1)),makeCard(crystal(12,1))],hand={querySelectorAll:()=>cards};
 animateCrystallineGrowth(root,hand,{matchId:'fixture',round:2});
 assert.deepEqual(cards.map(c=>c.face.children.length),[1,1,0]);
 assert.equal(cards[0].face.children[0].style['background-image'],'url("./assets/crystalline-first-edition-v1191/growth-8-10-v1194.webp")');
 animateCrystallineGrowth(root,hand,{matchId:'fixture',round:2});assert.equal(cards[0].face.children.length,1);
 const replaced=makeCard(crystal(8,1));animateCrystallineGrowth(root,{querySelectorAll:()=>[replaced]},{matchId:'fixture',round:2});
 assert.equal(replaced.face.children.length,1);assert.match(replaced.face.children[0].style['--crystal-morph-delay'],/^-/);
 const quiet=makeCard(crystal(8,2)),quietHand={querySelectorAll:()=>[quiet]};
 animateCrystallineGrowth(root,quietHand,{matchId:'fixture',round:3,motion:false});
 animateCrystallineGrowth(root,quietHand,{matchId:'fixture',round:3,motion:true});
 assert.equal(quiet.face.children.length,0);
});

test('each threshold maps to a real stop-motion sheet, never a foil or a false growth tier',()=>{
 const forms=[[crystal(7,1),'7-8'],[crystal(8,1),'8-10'],[crystal(10,1),'10-12'],[crystal(7,2),'8-10'],[crystal(7,3),'10-12']];
 for(const [rank,pair] of forms){const path=crystallineGrowthAtlas(rank);assert.ok(path.endsWith('growth-'+pair+'-v1194.webp'));assert.ok(existsSync(path));const data=readFileSync(path);assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP')}
 assert.equal(crystallineGrowthAtlas(crystal(12,1)),null);assert.equal(crystallineGrowthAtlas(crystal(7)),null);
 const css=readFileSync('crystalline-cards-v1191.css','utf8');assert.match(css,/steps\(1,end\)/);assert.match(css,/background-size:500% 500%/);assert.match(css,/96%\{background-position:100% 100%\}/);
});
