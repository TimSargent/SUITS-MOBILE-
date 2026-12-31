import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
// Test the actual Arsenal renderer from the account page and the real deck manager;
// the server profile fixture intentionally contains no live account or network access.
const source=readFileSync('accounts-v070.html','utf8');

const css=[...source.matchAll(/<style(?:\s[^>]*)?>[\s\S]*?<\/style>|<link\s[^>]*rel="stylesheet"[^>]*>/g)].map(x=>x[0]).join('\n');
const fixture=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">${css}</head><body class="suits-v11" data-screen="home"><main style="width:min(100%,520px);margin:auto;padding:12px;box-sizing:border-box"><section id="arsenal" class="panel"><h2>Arsenal</h2><select id="store-faction"></select><p id="store-bank"></p><div id="store-items"></div></section><section class="panel" id="deck-nav-slot"></section></main><script type="module">
import {catalog,deckOwns,DECK_FACTIONS} from '/deck-loadouts-v1156.mjs';
import {createDeckController,deckSelect,mountDeckManager,renderArsenalPolish} from '/deck-loadout-ui-v1156.mjs';
import {deckAbilityDescription} from '/deck-ability-descriptions-v1164.mjs';
import {progressionOf,factionPlayable,abilityProgressText,crystallineProgressText} from '/faction-progression-v1221.mjs';
const $=id=>document.getElementById(id),CRYSTALLINE='Crystalline',displayFaction=f=>f,esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let profile={progression:{accountXp:2000,factionXp:{Verd:1000},wins:4,sessions:1,legacyUnlocks:{},founderCpPlaytest:false,crystallineUnlocked:false}};
const arsenalItems=f=>catalog(f).map(a=>({...a,desc:deckAbilityDescription(a.id)})),owned=(f,id)=>deckOwns(profile,f,id);
const state={kind:'faction'};function renderStore(){const f=$('store-faction').value;if(state.faction!==f){state.faction=f;state.kind=f==='Crystalline'?'universal':'faction';state.expanded=null;state.future=false}renderArsenalPolish({root:$('store-items'),bank:$('store-bank'),profile,faction:f,items:arsenalItems(f),state,onRender:renderStore})}
const c=createDeckController({loadDecks:async()=>({uid:'fixture',data:{active:'starter:Verd',decks:[]},profile}),auth:async()=>({user:{id:'fixture'}}),saveDecks:async()=>{}});
const manager=mountDeckManager($('deck-nav-slot'),c);const picker=deckSelect(c);$('deck-nav-slot').before(picker.select);
for(const f of DECK_FACTIONS)$('store-faction').append(new Option(f,f));$('store-faction').value='Verd';$('store-faction').onchange=renderStore;
await c.load();renderStore();manager.render();
window.fixture={update(p){profile={progression:p};c.setProfile(profile);picker.render();manager.render();renderStore()}};
</script></body></html>`;
const root=process.cwd(),mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.ttf':'font/ttf'};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/fixture'){res.writeHead(200,{'Content-Type':'text/html'});res.end(fixture);return}const f=resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+'/')||!existsSync(f)||!statSync(f).isFile()){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream'});res.end(readFileSync(f));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const engine=process.env.VISUAL_ENGINE||'chromium';const out=resolve(process.env.VISUAL_OUTPUT||'/tmp/suits-progression');mkdirSync(out,{recursive:true});let browser;
try{
 browser=await (engine==='webkit'?webkit:chromium).launch();
 for(const width of [375,430]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base+'/fixture');await page.waitForFunction(()=>!!window.fixture);assert.ok(await page.locator('.deck-ability-row').count()>0);
  await page.locator('#store-items .deck-future summary').click();const apex=page.locator('#store-items .deck-ability-row').filter({hasText:'Apex Evolution'});await apex.locator('button').click();assert.match(await apex.innerText(),/1,000 \/ 7,500 Verd XP/);assert.match(await apex.innerText(),/Locked/);
  await page.screenshot({path:resolve(out,engine+'-'+width+'-arsenal.png'),animations:'disabled'});
  await page.locator('#store-faction').selectOption('Crystalline');await page.locator('#store-bank summary').click();assert.match(await page.locator('#store-bank').innerText(),/2,000 \/ 10,000 XP or 4 \/ 35 wins/);
  assert.equal(await page.locator('select[aria-label="Deck loadout"] option[value="starter:Crystalline"]').isDisabled(),true);
  await page.getByRole('button',{name:'+ Create new deck',exact:true}).click();
  await page.locator('select[aria-label="Faction"]').selectOption('Verd');
  await page.locator('#deck-nav-slot').getByRole('button',{name:'+ Add ability',exact:true}).click();await page.locator('#deck-nav-slot').getByText('Show locked abilities',{exact:true}).click();const lockedApex=page.locator('#deck-nav-slot .deck-ability-row').filter({hasText:'Apex Evolution'});await lockedApex.locator('.deck-ability').click();assert.equal(await lockedApex.getByRole('button',{name:'Equip ability'}).count(),0);
  await page.evaluate(()=>window.fixture.update({accountXp:10000,factionXp:{Verd:10000},wins:35,sessions:4,legacyUnlocks:{},crystallineUnlocked:true}));
  assert.equal(await page.locator('select[aria-label="Deck loadout"] option[value="starter:Crystalline"]').isDisabled(),false);
  assert.equal(await lockedApex.getByRole('button',{name:'Equip ability'}).count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  assert.deepEqual(errors,[]);await page.close();console.log(engine,width,'passed Arsenal, XP labels, deck selection and Crystalline lock');
 }
}finally{await browser?.close();server.close();}
