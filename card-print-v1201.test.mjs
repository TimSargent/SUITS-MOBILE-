import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DIAMOND_RANKS,ALIEN_COLLECTIBLE_RANKS,collectibleIdentity,uniqueAlienMatchCard,rankForCard,humanCard} from './diamonds-collector-v1165.mjs';
import {serializedCardMarkup} from './collection-base-decks-v1188.mjs';
import {crystallineArtwork} from './crystalline-cards-v1191.mjs';
const factions=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
const cards=factions.flatMap(faction=>Array.from({length:13},(_,i)=>{
 const c={faction,edition:1,serial:9,card_position:i+1,owner_user_id:'fixture',card_count:13,foil_positions:[],art_variant:'standard'};
 return {...c,card_id:collectibleIdentity(rankForCard(c),c).cardId};
}));
test('all 78 issued cards use a single mirrored, live print layer and precisely one permanent ID',()=>{
 assert.equal(new Set(cards.map(c=>c.card_id)).size,78);
 for(const c of cards){
  const rank=rankForCard(c),h=serializedCardMarkup(rank,c.faction,'play:'+rank,'',c);
  assert.equal((h.match(/class="suits-print-layer /g)||[]).length,1,c.card_id);
  const v=[...h.matchAll(/class="suits-print-value">([^<]+)</g)].map(m=>m[1]);
  assert.equal(v.length,2);assert.equal(v[0],v[1]);assert.equal((h.match(/Nº 00009/g)||[]).length,1);
  assert.ok(h.includes('data-collector-id="'+c.card_id+'"'));
  assert.ok(h.includes('>'+String(c.card_position).padStart(2,'0')+'/13<'));
  assert.ok(h.includes('data-action="play:'+rank+'"'));
 }
});
test('guests and unauthenticated records cannot receive a serial or edition',()=>{
 for(const c of cards){
  for(const row of [null,{...c,owner_user_id:null},{...c,serial:10}]){
   assert.doesNotMatch(serializedCardMarkup(rankForCard(c),c.faction,'','',row),/Nº |data-collector-id|class="suits-print-edition"/);
  }
 }
});
test('unique Crystalline 10 and 12 preserve their exact identity through all growth tiers, not repeated 7/8',()=>{
 for(const [base,pos] of [[500,12],[520,13]])for(let g=0;g<4;g++){
  const rank=base+g,c=uniqueAlienMatchCard(rank,'Crystalline',cards);
  assert.equal(c.card_position,pos);
  const h=serializedCardMarkup(rank,'Crystalline','','',c);
  assert.ok(h.includes(c.card_id));assert.ok(h.includes('>'+String(crystallineArtwork(rank).form===12?(base-400)/10+2*g:(base-400)/10+2*g)+'<'));
 }
 for(const base of [470,480])for(let g=0;g<4;g++)assert.equal(uniqueAlienMatchCard(base+g,'Crystalline',cards),null);
 assert.equal(uniqueAlienMatchCard(500,'Crystalline',cards.concat(cards.filter(c=>c.faction==='Crystalline'&&c.card_position===12))),null);
});
test('Verd backfill preserves every existing card, grants standard finishes only and hooks new signups',()=>{
 const sql=readFileSync('scripts/verd-serialization-v1201.sql','utf8');
 assert.match(sql,/values\('Verd',1,new.serial,new.owner_user_id,13,new.original_signup_at,'\{\}'::smallint\[\],'standard'\)/);
 assert.match(sql,/before_hash is distinct from after_hash/);
 assert.match(sql,/actual<>missing\*13/);
 assert.match(sql,/after insert on public.suits_collectible_decks/);
 assert.match(sql,/revoke all on function suits_collectibles_private.award_verd_from_diamond\(\) from public,anon,authenticated/);
 assert.doesNotMatch(sql,/(?:delete from|update) public\.suits_collectible_(?:cards|decks)/i);
});
