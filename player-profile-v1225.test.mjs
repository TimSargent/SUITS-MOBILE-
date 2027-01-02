import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8'),menu=read('suits-live-v1180.mjs'),home=read('accounts-v070.html');
test('Player Profile is the single route for account progression and the unfinished customization row is removed',()=>{
 assert.match(menu,/profile:\['profile-nav','settings-nav','dev-room-nav','sign-out'\]/);
 assert.doesNotMatch(menu,/service:\['medal-nav'\]|navigate\('service'\)|v11-full-service|Commander snapshot/);
 assert.match(menu,/for\(const id of \['medal-nav','cloud-nav','customization-nav'\]\)\$\(id\)\.closest\('\.match-menu'\)\.remove\(\)/);
 assert.match(menu,/profilePanel\.append\(\$\('profile-stats'\),secondary,medalDetails,accountDetails\)/);
 assert.match(menu,/multiplayer-v100\.html\?v=1248#history/);
 assert.match(home,/if\(id==='profile-nav'\)\{[^\n]*renderMedalGallery\(\)/);
});
test('the same cloud and backup controls are reparented with original handlers, not duplicated',()=>{
 for(const id of ['cloud-status','cloud-retry','export-profile','medal-grid','profile-label','profile-stats'])assert.equal(home.match(new RegExp('id="'+id+'"','g'))?.length,1,id);
 assert.match(menu,/cloudActions\.append\(\$\('cloud-retry'\),exportButton\)/);
 assert.match(menu,/medalDetails\.append\(medalGallery\)/);
 assert.match(home,/\$\('cloud-retry'\)\.onclick=\(\)=>\{if\(syncCloud\.enabled\(\)\)syncCloud\.sync\(profile\)/);
 assert.match(home,/JSON\.stringify\(profile,null,2\)/);
 assert.match(home,/if\(\$\('medal-gallery'\)\?\.closest\('#profile-menu'\)\)renderMedalGallery\(\)/);
});
test('the new menu, patch notes, and Tables UI are version aligned',()=>{
 assert.match(home,/suits-live-v1180\.mjs\?v=1248-menu/);
 assert.match(home,/suits-home-v1180\.css\?v=1248-menu/);
 assert.match(read('tables-battlefield.mjs'),/TABLES_UI_BUILD='1.2.48'/);
 assert.equal(JSON.parse(read('patch-notes.json'))[0].version,'1.2.48');
});

test('the actual inline home module parses as JavaScript before visual testing',()=>{
 const script=home.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];assert.ok(script);
 const checked=spawnSync(process.execPath,['--check','--input-type=module'],{input:script,encoding:'utf8'});
 assert.equal(checked.status,0,checked.stderr);
});
