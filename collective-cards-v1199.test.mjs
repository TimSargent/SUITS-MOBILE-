import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {alienCard,collectiveMatchAppearance} from './battle-cards-v1150.mjs';
import {ALIEN_COLLECTIBLE_RANKS,collectibleIdentity,collectibleFinish} from './diamonds-collector-v1165.mjs';
import {serializedCardMarkup,collectionCardMarkup,collectionRows} from './collection-base-decks-v1188.mjs';
import {verifiedIdentity} from './card-inspector-v1167.mjs';
const faction='Alien Collective';
const fixture=(position,serial=9,owner='owner')=>({faction,edition:1,serial,card_position:position,card_count:13,owner_user_id:owner,card_id:'ALIENCOLLECTIVE-01-'+String(serial).padStart(5,'0')+'-'+String(position).padStart(2,'0'),foil_positions:[]});
const ranks=ALIEN_COLLECTIBLE_RANKS[faction];
test('all thirteen original faces use the same art files; distinct physical cards retain their complete IDs',()=>{
 const cards=ranks.map((_,i)=>fixture(i+1)),immutable=structuredClone(cards);
 const rows=collectionRows(cards).filter(r=>r.faction===faction);
 assert.equal(rows.length,13);
 assert.equal(new Set(rows.map(r=>r.id)).size,13);
 for(const row of rows){
  const rank=row.rank,card=row.card,id=collectibleIdentity(rank,card);
  const art=rank===106?'drone':rank===108?'demon':'queen';
  assert.ok(existsSync('assets/alien-'+art+'-v1055.webp'));
  const html=collectionCardMarkup(row);
  assert.ok(html.includes('assets/alien-'+art+'-v1055.webp'));
  assert.ok(html.includes('data-collector-id="'+card.card_id+'"'));
  assert.ok(html.includes('Nº '+id.serial));
  assert.ok(html.includes('>'+id.position+'/13</span>'));
  assert.equal((html.match(/class="suits-print-serial collective-serial"/g)||[]).length,1);
  assert.equal((html.match(/class="suits-print-position"/g)||[]).length,1);
  assert.match(html,/suits-print-top/);assert.match(html,/suits-print-bottom/);
  assert.equal(verifiedIdentity({faction,rank,collectorId:row.id},cards).cardId,card.card_id);
 }
 assert.deepEqual(cards,immutable);
});
test('a transferred physical card retains its original serial and position',()=>{
 const row=fixture(8,1,'new-owner');
 const html=serializedCardMarkup(108,faction,'inspect','',row);
 assert.match(html,/ALIENCOLLECTIVE-01-00001-08/);
 assert.match(html,/Nº 00001/);assert.match(html,/>08\/13</);
});
test('a repeated rank without a verified exact card must never display an inferred identity',()=>{
 const actual=fixture(1);
 for(const card of [null,{...actual,card_id:undefined},{...actual,owner_user_id:null},{...actual,card_position:2},{...actual,card_id:'ALIENCOLLECTIVE-01-00009-02'},fixture(8),{...actual,faction:'Crystalline'}]){
  assert.doesNotMatch(alienCard(106,'deploy:0','',card),/data-collector-id|Nº |suits-print-position|suits-print-crown/);
 }
 assert.match(alienCard(106,'deploy:0','',actual),/data-action="deploy:0"/);
 assert.notEqual(alienCard(106,'','',fixture(1)),alienCard(106,'','',fixture(2)));
 assert.match(alienCard(106,'','swarm-boost',actual),/7 points/);
 assert.match(alienCard(108,'','swarm-blocked',fixture(8)),/BLOCKED/);
});
test('the new typography is the locked font, bottom corner rotates and all production routes load the same format',()=>{
 const css=readFileSync('card-print-standard-v1201.css','utf8');
 assert.match(css,/font:400 var\(--suits-index-font\)\/1 "Suits Stencil"/);
 assert.match(css,/--suits-index-font:max\(13cqw,11px\)/);
 assert.match(css,/\.suits-print-bottom\{[^}]*transform:rotate\(180deg\)/);
 assert.match(readFileSync('collective-cards-v1199.css','utf8'),/object-fit:contain!important;transform:none!important/);
 for(const file of ['accounts-v070.html','multiplayer-v100.html','tables-lab.html','collection-v1165.html','trading-table-v1176.html']){
  const source=readFileSync(file,'utf8');
  assert.match(source,/collective-cards-v1199\.css\?v=1200/);
 }
});

test('every Collective value and faction emblem is an exact mirrored corner pair',()=>{
 for(const [rank,value] of [[106,6],[108,8],[103,3]]){
  const html=alienCard(rank);
  const corners=[...html.matchAll(/<span class="suits-print-corner suits-print-(?:top|bottom)">([\s\S]*?<\/svg><\/span>)<\/span>/g)];
  assert.equal(corners.length,2);
  assert.equal(corners[0][1],corners[1][1]);
  assert.ok(corners[0][1].includes('class="suits-print-value">'+value+'</span>'));
  assert.match(corners[0][1],/M12 3 22 21 2 21Z/);
 }
 const css=readFileSync('card-print-standard-v1201.css','utf8');
 assert.match(css,/\.suits-print-top\{top:var\(--suits-index-y\);left:var\(--suits-index-x\)/);
 assert.match(css,/\.suits-print-bottom\{bottom:var\(--suits-index-y\);right:var\(--suits-index-x\);transform:rotate\(180deg\)/);
});

test('the exact copper crown is a transparent RGBA asset, including its hollow center',()=>{
 const css=readFileSync('collective-cards-v1199.css','utf8');
 assert.match(css,/background:transparent url\("\.\/assets\/collective-crown-v1199\.png"\) center\/contain no-repeat/);
 const bytes=readFileSync('assets/collective-crown-v1199.png');
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
 assert.equal(width,74);assert.equal(height,55);
 assert.equal(bytes[24],8);assert.equal(bytes[25],6);assert.equal(bytes[28],0);
 const chunks=[];
 for(let offset=8;offset<bytes.length;){
  const size=bytes.readUInt32BE(offset),type=bytes.toString('ascii',offset+4,offset+8);
  if(type==='IDAT')chunks.push(bytes.subarray(offset+8,offset+8+size));
  offset+=size+12;
 }
 const raw=inflateSync(Buffer.concat(chunks)),stride=width*4,pixels=Buffer.alloc(stride*height);
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c};
 for(let y=0;y<height;y++){
  const filter=raw[y*(stride+1)];
  for(let x=0;x<stride;x++){
   const i=y*stride+x,left=x>=4?pixels[i-4]:0,above=y?pixels[i-stride]:0,corner=y&&x>=4?pixels[i-stride-4]:0;
   const correction=[0,left,above,Math.floor((left+above)/2),paeth(left,above,corner)][filter];
   assert.notEqual(correction,undefined);pixels[i]=(raw[y*(stride+1)+x+1]+correction)&255;
  }
 }
 const alpha=(x,y)=>pixels[(y*width+x)*4+3];
 for(const [x,y] of [[0,0],[73,0],[0,54],[73,54],[36,33]])assert.equal(alpha(x,y),0);
 assert.equal(alpha(36,8),255);
});

test('only Drone and Demon captions sit midway between art and collector footer',()=>{
 for(const [rank,art,label] of [[106,'drone','DRONE'],[108,'demon','DEMON'],[103,'queen','QUEEN']]){
  assert.ok(alienCard(rank).includes('class="collective-unit collective-unit-'+art+'">'+label+'</span>'));
 }
 const css=readFileSync('collective-cards-v1199.css','utf8');
 assert.match(css,/\.collective-unit\{[^}]*bottom:12\.3%/);
 assert.match(css,/\.collective-unit:is\(\.collective-unit-drone,\.collective-unit-demon\)\{bottom:18\.2%\}/);
});

test('only the Queen artwork is scaled to ninety percent; the inset border is removed and all text stays fixed',()=>{
 const queen=alienCard(103,'','',fixture(13));
 assert.match(queen,/class="collective-print collective-print-queen"/);
 assert.doesNotMatch(queen,/collective-original-frame|collective-queen-art-window/);
 assert.match(queen,/class="alien-face" src="\.\/assets\/alien-queen-v1055\.webp"/);
 assert.match(queen,/ALIENCOLLECTIVE-01-00009-13/);
 for(const rank of [106,108])assert.doesNotMatch(alienCard(rank),/collective-print-queen|collective-original-frame|collective-queen-art-window/);
 const css=readFileSync('collective-cards-v1199.css','utf8');
 assert.match(css,/\.collective-print-queen>\.alien-face\{[^}]*transform:scale\(\.90\)!important/);
});

test('all three cards crop out the baked decorative line without resizing Drone or Demon art',()=>{
 const css=readFileSync('collective-cards-v1199.css','utf8');
 assert.match(css,/\.collective-print>\.alien-face\{[^}]*transform:none!important;[^}]*clip-path:inset\(5\.7% 6%\)/);
 assert.match(css,/\.collective-print-queen>\.alien-face\{[^}]*clip-path:polygon/);
 for(const rank of [106,108,103]){
  assert.equal((alienCard(rank).match(/class="alien-face"/g)||[]).length,1);
  assert.doesNotMatch(alienCard(rank),/collective-original-frame|collective-queen-art-window/);
 }
});

test('collector overlays use the true outer card face, not the narrower artwork print',()=>{
 const css=readFileSync('collective-cards-v1199.css','utf8');
 assert.match(css,/\.collective-face\{[^}]*inset:0;[^}]*--collective-corner-x:4%;--collective-corner-y:3\.5%/);
 assert.doesNotMatch(css,/\.collective-print\{[^}]*--collective-corner-/);
 assert.match(css,/\.collective-serial\{[^}]*top:3%;right:4\.2%;[^}]*font:400 3\.5cqw/);
 assert.match(css,/\.collective-footer\{[^}]*bottom:3\.2%;left:4\.2%;right:22%/);
 for(const [rank,position] of [[106,1],[108,8],[103,13]]){
  assert.match(alienCard(rank,'','',fixture(position)),/collective-old-title-mask"><\/span><\/span><span class="collective-unit[^"]*">[^<]+<\/span><span class="suits-print-frame/);
 }
});

test('authorized individual foil and standard cards share the exact print formatting',()=>{
 const css=readFileSync('collective-cards-v1199.css','utf8');
 assert.match(css,/collective-live-foil/);assert.match(css,/prefers-reduced-motion:reduce/);
 for(const [rank,position,art] of [[106,1,'drone'],[108,8,'demon'],[103,13,'queen']]){
  const card={...fixture(position),foil_positions:[position]};
  const html=alienCard(rank,'','',card);
  assert.match(html,/collective-foil-owned/);
  assert.match(html,new RegExp('src="./assets/collective-foil-v1200/'+art+'-foil.webp"'));
  assert.ok(existsSync('assets/collective-foil-v1200/'+art+'-foil.webp'));
  assert.equal(collectionRows([card]).find(r=>r.kind==='owned').finish,'foil');
  assert.doesNotMatch(alienCard(rank,'','',fixture(position)),/collective-foil-owned|collective-foil-appearance/);
  assert.equal(collectibleFinish(rank,{...card,card_id:null}),'standard');
  assert.equal(collectibleFinish(rank,{...card,owner_user_id:null}),'standard');
 }
 const inspector=readFileSync('card-inspector-v1167.mjs','utf8');
 assert.match(inspector,/mountCollectiveFoil/);
 assert.match(inspector,/source.classList.contains\('collective-foil-appearance'\)/);
});
test('duplicate combat ranks never receive a guessed serial and use foil art only when all matching slots are foil',()=>{
 const cards=ranks.map((r,i)=>({...fixture(i+1,1),foil_positions:[i+1]}));
 assert.deepEqual(collectiveMatchAppearance(106,cards),{faction,visual_foil:true});
 assert.deepEqual(collectiveMatchAppearance(108,cards),{faction,visual_foil:true});
 const drone=alienCard(106,'','',collectiveMatchAppearance(106,cards));
 assert.match(drone,/collective-foil-appearance/);
 assert.doesNotMatch(drone,/collective-foil-owned|data-collector-id|Nº /);
 assert.equal(collectiveMatchAppearance(106,cards.slice(1)),null);
 const changed=structuredClone(cards);changed[0].foil_positions=[];
 assert.equal(collectiveMatchAppearance(106,changed),null);
 assert.equal(collectiveMatchAppearance(106,[...cards,cards[0]]),null);
 assert.equal(collectiveMatchAppearance(103,cards).card_id,'ALIENCOLLECTIVE-01-00001-13');
});
