import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canonicalCard,ownedOptions,prepareOffer,availableActions,cardLabel,countIncoming} from './trading-table-v1176.mjs';
const card=(serial,pos,foil=false)=>({card_id:'DIA-01-'+String(serial).padStart(5,'0')+'-'+String(pos).padStart(2,'0'),faction:'Diamonds',edition:1,serial,card_position:pos,card_count:13,foil_positions:foil?[pos]:[],art_variant:'standard'});
const king=card(2,13,true),other=card(1,13),ace=card(2,1),players=['Commander'];
const id='61c906a3-fc7d-454a-ba11-96a9f1854f0a';
test('Trade previews preserve exact card IDs and foil; reject mismatched metadata',()=>{
 assert.equal(canonicalCard(king).card_id,king.card_id);assert.match(cardLabel(king),/King · Diamonds · Nº 00002 · Foil/);
 assert.equal(canonicalCard({...king,card_id:ace.card_id}),null);
 assert.equal(canonicalCard({...king,serial:7}),null);
});
test('Reserved outgoing cards cannot be offered twice',()=>{
 const own=ownedOptions([king,ace],[{direction:'outgoing',status:'pending',offered:king}]);
 assert.equal(own.find(c=>c.card_id===king.card_id).reserved,true);
 assert.throws(()=>prepareOffer({id,kind:'trade',recipient:'Commander',offered:king.card_id,requested:other.card_id},own,[other],players),/open offer/);
});
test('Trade requires both available cards and recipient; gift requests no card',()=>{
 const own=ownedOptions([king,ace]);
 assert.deepEqual(prepareOffer({id,kind:'trade',recipient:'Commander',offered:king.card_id,requested:other.card_id},own,[other],players),{id,kind:'trade',recipient:'Commander',offered:king.card_id,requested:other.card_id});
 assert.throws(()=>prepareOffer({id,kind:'trade',recipient:'Commander',offered:king.card_id,requested:'wrong'},own,[other],players),/receive/);
 assert.throws(()=>prepareOffer({id,kind:'gift',recipient:'Commander',offered:king.card_id,requested:other.card_id},own,[],players),/gift/);
 assert.equal(prepareOffer({id,kind:'gift',recipient:'Commander',offered:ace.card_id},own,[],players).requested,null);
 assert.throws(()=>prepareOffer({id,kind:'gift',recipient:'Other',offered:ace.card_id},own,[],players),/commander/);
});
test('Only recipients get accept/decline; only sender gets cancel; closed offers are read-only',()=>{
 assert.deepEqual(availableActions({status:'pending',direction:'incoming'}),['accept','decline']);
 assert.deepEqual(availableActions({status:'pending',direction:'outgoing'}),['cancel']);
 for(const status of ['completed','declined','expired','cancelled','unavailable'])assert.deepEqual(availableActions({status,direction:'incoming'}),[]);
 assert.equal(countIncoming([{status:'pending',direction:'incoming'},{status:'pending',direction:'outgoing'},{status:'completed',direction:'incoming'}]),1);
});
test('Standalone Trading Table and marketplace disabled, production menu and lobby link',()=>{
 const home=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8'),lobby=readFileSync(new URL('./multiplayer-v100.html',import.meta.url),'utf8'),ui=readFileSync(new URL('./trading-table-ui-v1176.mjs',import.meta.url),'utf8');
 assert.match(home,/id="trading-nav" href="\.\/trading-table-v1176\.html"/);
 assert.match(lobby,/trading-table-v1176\.html\?player=/);
 assert.match(ui,/COMING LATER/);assert.doesNotMatch(ui,/tradingTable\(['"](?:purchase|buy|sale|listing)/);
 assert.match(ui,/confirmAction\(/);assert.match(ui,/renderCardLegacy/);assert.match(ui,/api.collectibleCards\(\)/);
});
test('Trading Table is directly below Career in the Play grid with shared navigation styling',()=>{
 const home=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8');
 const menu=readFileSync(new URL('./suits-live-v1115.mjs',import.meta.url),'utf8');
 const css=readFileSync(new URL('./suits-live-v110.css',import.meta.url),'utf8');
 assert.match(menu,/play:\['home-profile','career','trading-nav','multiplayer-nav','competitive','rules-nav'\]/);
 assert.ok(home.indexOf('id="career"')<home.indexOf('id="trading-nav"')&&home.indexOf('id="trading-nav"')<home.indexOf('id="competitive"'));
 assert.equal((home.match(/id="trading-nav"/g)||[]).length,1);
 assert.match(menu,/append\(tradingSummary\)/);
 assert.match(css,/\.v11-page\{display:grid;gap:10px\}/);
 assert.match(css,/\.match-menu>button,#home\[data-v11\] \.match-menu>a\.home-nav\{display:flex;gap:11px;min-height:65px/);
 assert.match(css,/\.match-menu>a\.home-nav\{width:100%;box-sizing:border-box;min-width:0\}/);
 assert.match(home,/suits-live-v1115\.mjs\?v=1177/);
 assert.match(home,/suits-live-v110\.css\?v=1177/);
});
