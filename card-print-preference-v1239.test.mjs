import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CARD_PRINT_KEY,LARGE_PRINT_SCALE,readCardPrint,installCardPrintPreference} from './card-print-preference-v1239.mjs';
import {humanCard} from './diamonds-collector-v1165.mjs';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};
function fixture(storage,settings=true){
 const handlers=new Map(),root={dataset:{}},preview={innerHTML:''};
 const options=['standard','large'].map(value=>({value,checked:false,addEventListener:(name,fn)=>handlers.set(value+name,fn)}));
 const group={querySelectorAll:()=>options};
 const doc={documentElement:root,getElementById:id=>settings?(id==='card-print-size'?group:id==='card-print-preview'?preview:null):null};
 const win={addEventListener:(name,fn)=>handlers.set(name,fn)};
 const markup=[humanCard(11,'Boffin'),humanCard(12,'Diamonds'),humanCard(13,'Verd')].join('');
 const api=installCardPrintPreference({storage,doc,win,previewMarkup:()=>markup});
 return {handlers,root,preview,options,markup,api};
}
test('default standard, large print exactly 175%, live selection and preserved real card markup',()=>{
 const storage=memory(),f=fixture(storage);
 assert.equal(LARGE_PRINT_SCALE,1.75);assert.equal(f.api.get(),'standard');assert.equal(f.root.dataset.cardPrint,'standard');assert.equal(f.options[0].checked,true);
 assert.equal(f.preview.innerHTML,f.markup);assert.match(f.markup,/boffin-collector-v1190/);assert.match(f.markup,/suits-print-value/);
 f.options[1].checked=true;f.handlers.get('largechange')();
 assert.equal(f.root.dataset.cardPrint,'large');assert.equal(storage.getItem(CARD_PRINT_KEY),'large');assert.equal(f.preview.innerHTML,f.markup);
 assert.equal(f.options[0].checked,false);
 f.api.set('standard');assert.equal(f.preview.innerHTML,f.markup);assert.equal(storage.getItem(CARD_PRINT_KEY),'standard');
});
test('preference persists across modes, reloads, cross-tab changes, and handles unavailable storage',()=>{
 const storage=memory();fixture(storage).api.set('large');
 for(const mode of ['career','competitive','warfare-social','warfare-ranked','tables','training']){
  const f=fixture(storage,false);assert.equal(f.root.dataset.cardPrint,'large',mode);
  storage.setItem(CARD_PRINT_KEY,'standard');f.handlers.get('storage')({key:CARD_PRINT_KEY});assert.equal(f.api.get(),'standard');
  storage.setItem(CARD_PRINT_KEY,'large');f.handlers.get('pageshow')({persisted:true});assert.equal(f.api.get(),'large');
 }
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 const f=fixture(blocked);assert.equal(readCardPrint(blocked),'standard');f.api.set('large');assert.equal(f.api.get(),'large');
 storage.setItem(CARD_PRINT_KEY,'invalid');assert.equal(readCardPrint(storage),'standard');
});
test('all active gameplay routes share opt-in print CSS, standard collector routes remain untouched',()=>{
 for(const route of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html','academy-v080.html']){
  const html=readFileSync(route,'utf8');assert.match(html,/card-print-preference-v1239\.css\?v=1241/);assert.match(html,/installCardPrintPreference\(/);
 }
 for(const route of ['collection-v1165.html','trading-table-v1176.html'])assert.doesNotMatch(readFileSync(route,'utf8'),/card-print-preference-v1239/);
 const css=readFileSync('card-print-preference-v1239.css','utf8');
 assert.match(css,/22\.75cqw,19\.25px/);assert.match(css,/17\.5cqw,12\.25px/);assert.match(css,/data-card-print=large/);assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/card:not\(:has\(\.suits-print-frame\)\)>\.corner/);
});
