import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deckInspectionRanks,deckSwipeTarget} from './deck-inspection-v1171.mjs';
import {DECK_FACTIONS,normalizeDecks,selectedDeck} from './deck-loadouts-v1156.mjs';
import {start,standardRules,value,DRONE,DEMON,QUEEN} from './suits-core.mjs';
import {mountDeckManager} from './deck-loadout-ui-v1156.mjs';
import {humanCard} from './diamonds-collector-v1165.mjs';
const sorted=a=>[...a].sort((a,b)=>a-b);
test('Every playable deck inspection shows the exact 13 starting cards, including duplicates',()=>{
 for(const faction of DECK_FACTIONS){
  const ranks=deckInspectionRanks(faction);
  assert.equal(ranks.length,13,faction);
  for(const random of [()=>0,()=>.4,()=>.999]){
   const p=start([faction,'Diamonds'],standardRules(),random).players[0];
   assert.deepEqual(sorted(ranks),sorted([...p.hand,...p.deck]),faction);
  }
  assert.ok(ranks.every(r=>Number.isFinite(value(r))),faction);
 }
 assert.deepEqual(deckInspectionRanks('Diamonds'),[14,2,3,4,5,6,7,8,9,10,11,12,13]);
 assert.deepEqual(deckInspectionRanks('Alien Collective'),[...Array(7).fill(DRONE),...Array(5).fill(DEMON),QUEEN]);
 assert.deepEqual(deckInspectionRanks('unknown'),[]);
});
test('Owned Verd relic cards retain the same IDs and finish while browsing, never on another account',()=>{
 const d={faction:'Verd',edition:1,serial:1,card_count:13,owner_user_id:'josh',art_variant:'joshua-relic',foil_positions:[1,11,12,13]};
 for(const rank of deckInspectionRanks('Verd')){
  const html=humanCard(rank,'Verd','inspect-deck','',d);
  assert.ok(html.includes('VERD-01-00001-'+String(rank===14?1:rank).padStart(2,'0')));
  assert.equal(html.includes('collector-verd-foil-'),[14,11,12,13].includes(rank));
  assert.doesNotMatch(humanCard(rank,'Verd','inspect-deck','',null),/VERD-01-00001|collector-verd-foil/);
 }
});
// Tiny DOM fixture exercises the deck builder's actual event handlers, without touching accounts.
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.value='';this.className='';this.textContent=''}
 setAttribute(k,v){this.attributes[k]=v}
 append(...xs){this.children.push(...xs)}
 replaceChildren(...xs){this.children=xs}
}
const find=(root,p)=>p(root)?root:root.children?.map(x=>find(x,p)).find(Boolean);
test('Browse selection is independent of equipped deck, supports all starters and custom loadouts',()=>{
 const previous=globalThis.document;globalThis.document={createElement:tag=>new Element(tag)};
 try{
  const root=new Element('div'),custom={id:'custom-verd',name:'Verd Foil',faction:'Verd',abilities:[]},data=normalizeDecks({decks:[custom],active:'starter:Diamonds'}),profile={};
  const controller={data,profile,ready:true,get active(){return selectedDeck(data,null,null,profile)},choose(){throw Error('Inspection cannot equip a deck')},write(){throw Error('Inspection cannot save a deck')}};
  const seen=[],manager=mountDeckManager(root,controller,{inspectDeck:d=>seen.push(d)});
  const pick=()=>find(root,n=>n.id==='deck-browser-select'),inspect=()=>find(root,n=>n.className==='deck-inspect-button');
  manager.render();assert.equal(pick().children.length,DECK_FACTIONS.length+1);assert.equal(pick().value,'starter:Diamonds');
  pick().value='custom-verd';pick().onchange();inspect().onclick();assert.equal(seen.at(-1).id,'custom-verd');assert.equal(data.active,'starter:Diamonds');
  manager.render();assert.equal(pick().value,'custom-verd');pick().value='starter:Crystalline';pick().onchange();inspect().onclick();assert.equal(seen.at(-1).faction,'Crystalline');
  find(root,n=>n.className==='deck-edit').onclick();inspect().onclick();assert.equal(seen.at(-1).name,'Verd Foil');
  manager.reset();assert.equal(pick().value,'starter:Diamonds');
 }finally{globalThis.document=previous}
});
test('Inspection reuses the card inspector in collection mode, without deployment recording or loadout writes',()=>{
 const s=readFileSync(new URL('./deck-inspection-v1171.mjs',import.meta.url),'utf8'),home=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8'),css=readFileSync(new URL('./deck-inspection-v1171.css',import.meta.url),'utf8');
 assert.match(s,/mountCardInspector\(\{root:rail,api,motion,collection:true\}\)/);
 assert.match(s,/inspector\.open\(/);assert.doesNotMatch(s,/inspector\.refresh|recordCollectibleEvents|saveDecks/);
 assert.match(home,/ownedDeckFor:\(f,r,d,position\)=>resolveCardSelection\(diamondCollection\.allForOwner\(profile\.accountUid\),f,r,d,position\)/);
 assert.match(home,/deckViewer\.reset\(\);decks\.reset\(\)/);
 assert.match(css,/scroll-snap-type:x mandatory/);assert.match(css,/prefers-reduced-motion/);
});

test('Swipe momentum is gradual, bounded and bidirectional',()=>{
 const target=(i,dx,ms,releaseSpeed)=>deckSwipeTarget(i,13,dx,2,ms,250,releaseSpeed);
 assert.equal(target(4,-48,260),5);
 assert.equal(target(4,48,260),3);
 assert.equal(target(4,-140,100),5);
 assert.equal(target(9,140,100),8);
 assert.equal(target(4,-240,100),6);
 assert.equal(target(4,-320,65),8);
 assert.equal(target(4,-320,65,0),5); // slow release after dragging
 assert.equal(target(4,-20,260),4); // tiny drag stays centered
 assert.equal(target(4,-5,80),null);
 assert.equal(deckSwipeTarget(4,13,-35,90,150,250),null);
 assert.equal(target(12,-320,65),12);
 assert.equal(target(1,320,65),0);
});
test('Deck glide remains unsnapped while easing and honors reduced motion',()=>{
 const s=readFileSync(new URL('./deck-inspection-v1171.mjs',import.meta.url),'utf8');
 assert.ok(s.includes("ease=1-Math.pow(1-t,3)"));
 assert.ok(s.includes("slideFrame=requestAnimationFrame(glide)"));
 assert.ok(s.includes("if(!smooth||!shouldAnimate())"));
 assert.ok(s.includes("rail.classList.add('is-dragging')"));
 assert.ok(s.includes("cancelSlide(true)"));
});
