import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldEffects,publicFieldEffects} from './field-effect-rules-v1076.mjs';
import {publicFieldEffects as edgeFieldEffects} from './supabase/functions/suits-pvp/field-effect-rules-v1076.mjs';
import {decorateFieldCard} from './field-effects-v1076.mjs';
import {humanCard} from './battle-ui-v1029.mjs';
const player=(faction,played,other={})=>({faction,played,...other});
test('online labels do not expose a selected card until it has been deployed',()=>{
 const s={round:2,phase:'play',players:[player('Boffin',[4],{ability:'overclock',target:13,hand:[13]}),player('Verd',[5],{ability:'mutation',target:5})]};
 assert.deepEqual(edgeFieldEffects(s),[[[]],[['+2']]]);
 s.players[0].played.push(13);
 const safe=edgeFieldEffects(s);
 assert.deepEqual(safe,[[[],['+4']],[['+2']]]);
 const spectatorView={players:s.players.map(({faction,played})=>({faction,played})),fieldEffects:safe};
 assert.match(decorateFieldCard(humanCard(13,'Boffin'),spectatorView,0,1),/field-effect-number">\+4.*OVERCLOCK/);
 assert.doesNotMatch(decorateFieldCard(humanCard(4,'Boffin'),spectatorView,0,0),/field-effect/);
});
test('ordinary cards, last-round effects, and canceled bonuses do not display false labels',()=>{
 const s={round:3,phase:'play',players:[player('Boffin',[7],{ability:'singularity'}),player('Afton Down',[5])],result:{round:2,abilities:['singularity'],aftonEvents:[],details:[{smallStraight:4}]}};
 assert.deepEqual(publicFieldEffects(s),[[['2×']],[[]]]);
 s.phase='end';
 s.result={round:3,abilities:['singularity'],aftonEvents:[{type:'countermeasure',side:1,effect:'singularity'}]};
 assert.deepEqual(publicFieldEffects(s),[[[]],[[]]]);
 assert.deepEqual(edgeFieldEffects(s),publicFieldEffects(s));
});
test('Apex and other deployment effects use the same match card treatment',()=>{
 const s={players:[player('Verd',[7,9],{ability:'apex'}),player('Diamonds',[4],{ability:'full-offensive'})]};
 assert.deepEqual(fieldEffects(s,0,1),['APEX']);
 assert.match(decorateFieldCard(humanCard(9,'Verd'),s,0,1),/field-effect-number">\+3.*APEX EVOLUTION/);
 assert.match(decorateFieldCard(humanCard(4,'Diamonds'),s,1,0),/FULL OFFENSIVE/);
});
test('the 2–3–4 bonus stays disabled in modes that do not allow it',()=>{
 const sides=[player('Verd',[2,3,4]),player('Diamonds',[4,5,6])];
 const s={phase:'play',round:1,players:sides,cfg:{smallStraight:false}};
 assert.deepEqual(edgeFieldEffects(s),[[[],[],[]],[[],[],[]]]);
 s.cfg.smallStraight=true;
 assert.deepEqual(edgeFieldEffects(s),[[['RUN'],['RUN'],['RUN']],[[],[],[]]]);
});
