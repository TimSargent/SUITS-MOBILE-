import test from 'node:test';
import assert from 'node:assert/strict';
import {start,play,next,value} from './engine-v1109.mjs';
import {tag,printed,originFaction,cardNote} from './universal-abilities-v1155.mjs';
import {humanCard,collectibleIdentity} from './diamonds-collector-v1165.mjs';
import {combatAlerts} from './combat-ability-alert-v1162.mjs';
const verd={faction:'Verd',edition:1,serial:1,card_count:13,owner_user_id:'test-owner',art_variant:'joshua-relic',foil_positions:[1,11,12,13]};
test('Shield Breaker halves the strongest effective card, floors, scores correctly and exiles it',()=>{
 const s=start(['Verd','Diamonds'],{universal:true,life:100},()=>.5);
 const ace=tag(s,14,'Diamonds',1);
 s.players[0].hand=[2,3,4];s.players[1].hand=[ace,9,5];s.players[0].ability='shield-breaker';s.leader=s.turn=0;
 for(const [i,r] of [[0,2],[1,ace],[0,3],[1,9],[0,4],[1,5]])assert.ok(play(s,i,r));
 const event=s.result.universalEvents[0];
 assert.equal(event.before,13);assert.equal(event.after,6);
 assert.equal(s.result.details[1].cardValues[0],6);
 assert.equal(s.result.details[1].base,20);
 assert.equal(s.result.damage[0],s.result.scores[1]-s.result.scores[0]);
 assert.ok(s.players[1].removed.includes(ace));
 assert.match(combatAlerts([event],1)[0].detail,/13 to 6 \(7 fewer card points\).*exiled/);
 assert.ok(next(s,()=>.5));
 assert.ok(![...s.players[1].discard,...s.players[1].hand,...s.players[1].deck].includes(ace));
});
test('numbered Verd cards retain complete matte markings and foil court stays exclusive',()=>{
 for(let r=2;r<=10;r++){
  const h=humanCard(r,'Verd','play:'+r,'',verd);
  assert.match(h,/suits-print-brand">SUITS<\/span><span class="suits-print-faction">VERD<\/span><span class="suits-print-position">\d\d\/13/);
  assert.match(h,/verd-shofar/);assert.match(h,/corner bottom/);assert.match(h,/01<\/b> \/ Nº 00001/);
  assert.ok(!h.includes('collector-foil'));
 }
 for(const r of [11,12,13,14]){
  const token=tag({},r,'Verd',1),card=humanCard(printed(token),originFaction(token,'Verd'),'play:'+token,'',verd);
  assert.ok(card.includes(collectibleIdentity(r,verd).cardId));assert.ok(card.includes('collector-foil'));
  assert.equal(value(token),value(r)+2);assert.equal(cardNote(token),'+2 UPGRADE');
 }
});
