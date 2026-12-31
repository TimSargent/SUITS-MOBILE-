import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const source=readFileSync('accounts-v070.html','utf8');
const css=[...source.matchAll(/<style(?:\s[^>]*)?>[\s\S]*?<\/style>|<link\s[^>]*rel="stylesheet"[^>]*>/g)].map(x=>x[0]).join('\n');
const fixture=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">${css}</head><body class="suits-v11" data-screen="home"><main style="max-width:900px;margin:auto;padding:12px"><section id="deck-nav-slot"></section><section id="arsenal-test" hidden><h2>Arsenal</h2><select id="store-faction"></select><div id="store-bank"></div><div id="store-items"></div><section id="passives"><details><summary>Passive abilities</summary>Second Chance</details></section></section><div id="mode-pickers" hidden></div></main><script type="module">
import {catalog,DECK_FACTIONS,starter} from '/deck-loadouts-v1156.mjs';
import {createDeckController,deckSelect,mountDeckManager,renderArsenalPolish} from '/deck-loadout-ui-v1156.mjs';
import {deckInspectionRanks,mountDeckViewer} from '/deck-inspection-v1171.mjs';
import {serializedCardMarkup} from '/collection-base-decks-v1188.mjs';
import {resolveCardSelection} from '/diamonds-collector-v1165.mjs';
const $=id=>document.getElementById(id);
let profile={progression:{accountXp:10000,factionXp:Object.fromEntries(DECK_FACTIONS.map(f=>[f,10000])),wins:35,sessions:4,crystallineUnlocked:true}};
let data={active:'starter:Diamonds',decks:DECK_FACTIONS.map((f,i)=>({id:'fixture-'+i,name:f+' Tactical',faction:f,abilities:starter(f,profile).abilities}))};
let writes=0,inspected=null;
const uid='fixture',cards=DECK_FACTIONS.slice(0,4).flatMap(f=>Array.from({length:13},(_,i)=>({faction:f,edition:1,serial:2,card_count:13,card_position:i+1,owner_user_id:uid,foil_positions:[]})));
const api={loadDecks:async()=>({uid,data,profile}),auth:async()=>({user:{id:uid}}),saveDecks:async next=>{writes++;data=next}};
const c=createDeckController(api);
const viewer=mountDeckViewer({api,renderCard:serializedCardMarkup,ownedDeckFor:(f,r,d,i)=>resolveCardSelection(cards,f,r,d,i),ownerName:()=>uid,ownerId:()=>uid,motion:()=>false});
const mgr=mountDeckManager($('deck-nav-slot'),c,{inventory:()=>cards,inspectDeck:(d,b)=>{inspected=d.id;viewer.open(d,b)}});
const state={kind:'faction'};const arsenal=()=>renderArsenalPolish({root:$('store-items'),bank:$('store-bank'),passives:$('passives'),profile,faction:$('store-faction').value,items:catalog($('store-faction').value),state,onRender:arsenal});
for(const f of DECK_FACTIONS)$('store-faction').append(new Option(f,f));$('store-faction').onchange=()=>{state.kind='faction';state.expanded=null;arsenal()};
await c.load();mgr.render();arsenal();
window.fixture={showArsenal(f){$('deck-nav-slot').hidden=true;$('arsenal-test').hidden=false;$('store-faction').value=f;$('store-faction').onchange()},showDecks(){$('deck-nav-slot').hidden=false;$('arsenal-test').hidden=true;mgr.reset()},newProfile(p){profile=p;c.setProfile(p);mgr.render();arsenal()},get data(){return data},get writes(){return writes},get inspected(){return inspected},mode(){const root=$('mode-pickers');root.hidden=false;$('deck-nav-slot').hidden=true;for(const mode of ['solo','warfare','tables']){const p=deckSelect(c,{mode});root.append(p.select,p.notice)}}};
</script></body></html>`;
const root=process.cwd(),mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.ttf':'font/ttf'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/fixture'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(fixture)}const f=resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+'/')||!existsSync(f)||!statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream'});res.end(readFileSync(f))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,engine=process.env.VISUAL_ENGINE||'chromium',out=resolve(process.env.VISUAL_OUTPUT||'visual-results',engine,'deck-polish');mkdirSync(out,{recursive:true});const browser=await (engine==='webkit'?webkit:chromium).launch();
const failures=[],passed=[];try{
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
await page.goto(base+'/fixture');await page.waitForFunction(()=>!!window.fixture);
const shots=async name=>{await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('img')].filter(i=>i.getClientRects().length).map(i=>i.decode().catch(()=>{})))});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:resolve(out,name+'.png'),animations:'disabled'});passed.push(name)};
const manager=page.locator('#deck-nav-slot');
await shots('my-decks');await manager.getByRole('button',{name:'Starters',exact:true}).click();assert.equal(await manager.locator('.deck-summary-card').count(),6);await shots('starters');await manager.getByRole('button',{name:'Custom',exact:true}).click();
for(const f of ['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline']){
 const token=f.toLowerCase().replaceAll(' ','-');const row=manager.locator('.deck-summary-card').filter({hasText:f+' Tactical'});await row.getByRole('button',{name:'Edit',exact:true}).click();assert.equal(await manager.locator('.deck-equipped-row').count(),5);await shots(token+'-equipped');
 await manager.getByRole('button',{name:'Cards · 13',exact:true}).click();const cards=manager.locator('.deck-art-grid .card');assert.equal(await cards.count(),13);await cards.evaluateAll(async els=>{await Promise.all(els.flatMap(e=>[...e.querySelectorAll('img')]).map(i=>i.decode()));if(els.some(e=>Math.abs(e.getBoundingClientRect().width/e.getBoundingClientRect().height-.7)>.04))throw Error('Card aspect ratio changed')});await shots(token+'-cards');
 if(!['Alien Collective','Crystalline'].includes(f)){await cards.first().click();await manager.locator('.deck-card-customize select').selectOption('base');assert.equal(await cards.first().getAttribute('data-collector-id'),null);await shots(token+'-edition')}
 await manager.getByRole('button',{name:/CP Abilities/}).click();await manager.getByRole('button',{name:'Replace ability',exact:true}).click();const rows=manager.locator('.deck-ability-row');assert.ok(await rows.count()>0);
 const notEquipped=rows.filter({hasNotText:'Equipped'});if(!(await notEquipped.count()))await manager.getByRole('button',{name:'Universal',exact:true}).click();
 const candidate=manager.locator('.deck-ability-row').filter({hasNotText:'Equipped'}).first();if(await candidate.count()){await candidate.locator('.deck-ability').click();await shots(token+'-select');await candidate.getByRole('button',{name:'Equip ability',exact:true}).click();await manager.locator('.deck-replace button').first().click();assert.equal(await manager.locator('.deck-equipped-row').count(),5)}
 else await manager.getByRole('button',{name:'‹ Back to deck'}).click();
 await manager.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.evaluate(f=>window.fixture.showArsenal(f),f);await shots(token+'-arsenal');await page.locator('#store-items').getByRole('button',{name:'Universal',exact:true}).click();await shots(token+'-universal');await page.evaluate(()=>window.fixture.showDecks());
}
assert.equal(await page.evaluate(()=>window.fixture.writes),0);
await page.evaluate(()=>window.fixture.newProfile({progression:{accountXp:2000,factionXp:{Verd:1000},wins:4,sessions:1}}));await page.evaluate(()=>window.fixture.showArsenal('Verd'));assert.match(await page.locator('#store-bank').innerText(),/1,000 XP/);assert.match(await page.locator('#store-bank').innerText(),/Parasitic Roots/);await shots('verd-next-unlock');await page.locator('#store-items .deck-future summary').click();await shots('verd-future-unlocks');
await page.evaluate(()=>window.fixture.showDecks());await manager.getByRole('button',{name:'Starters',exact:true}).click();const crystal=manager.locator('.deck-summary-card').filter({hasText:'Crystalline Starter'});assert.ok(await crystal.getByRole('button',{name:'Equip',exact:true}).isDisabled());await crystal.getByText('Unlock requirements',{exact:true}).click();await shots('crystalline-locked');
await page.evaluate(()=>{window.fixture.newProfile({progression:{accountXp:10000,factionXp:{Verd:10000},wins:35,sessions:4,crystallineUnlocked:true}});window.fixture.showDecks()});await manager.locator('.deck-summary-card').filter({hasText:'Verd Tactical'}).getByRole('button',{name:'Edit',exact:true}).click();await manager.getByRole('button',{name:'Replace ability',exact:true}).click();await manager.getByRole('button',{name:'Universal',exact:true}).click();const ghost=manager.locator('.deck-ability-row').filter({hasText:'Ghost'});await ghost.locator('.deck-ability').click();await ghost.getByRole('button',{name:'Equip ability'}).click();await manager.locator('.deck-replace button').first().click();await manager.getByRole('button',{name:'SAVE & EQUIP'}).click();await page.waitForFunction(()=>window.fixture.writes===1);assert.ok(await page.evaluate(()=>window.fixture.data.decks.find(d=>d.id==='fixture-1').soloAbilities.includes('ghost')));await page.evaluate(()=>window.fixture.mode());assert.equal(await page.locator('#mode-pickers .deck-mode-warning:not([hidden])').count(),2);await shots('mode-restrictions');await page.evaluate(()=>{document.getElementById('mode-pickers').hidden=true;window.fixture.showDecks()});
await page.setViewportSize({width:320,height:568});await shots('small-phone');await page.setViewportSize({width:768,height:1024});await shots('tablet');await page.setViewportSize({width:1440,height:900});await shots('desktop');assert.deepEqual(errors,[]);console.log('Deck polish '+engine+' passed '+passed.length+' visual states');
}finally{await browser.close();server.close()}
