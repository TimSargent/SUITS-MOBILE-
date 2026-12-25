import {runInNewContext} from 'node:vm';
import {entitledDeck,starter} from './deck-loadouts-v1156.mjs';
import {passiveAccess} from './full-arsenal-v1110.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as e from './suits-core.mjs';
import {DECK_FACTIONS,catalog,modeAbilities} from './deck-loadouts-v1156.mjs';
import {xpMilestone} from './faction-progression-v1221.mjs';
import {soloArsenal,soloCard,soloOffensive,soloDifficulty,chooseSoloCommand} from './solo-stratos-v1230.mjs';
import {simulateSolo} from './scripts/simulate-solo-xp.mjs';

const profile=(xp,accountXp=xp)=>({progression:{accountXp,factionXp:{Diamonds:xp,Boffin:99999}}});
function fixture(f,xp=0,accountXp=xp) {
  const access=soloArsenal(profile(xp,accountXp),'Diamonds',f);
  const s=e.start(['Diamonds',f],{...e.standardRules(),universal:true,crystalCP:true,
    combatReactions:true,reckoning:true,abilityAccess:[[],access],deckAbilities:[[],access]},()=>0.4);
  s.phase='shop';s.players[1].cp=20;
  return s;
}

test('every solo unlock uses its own threshold and the active player faction or account XP',()=>{
  for(const f of DECK_FACTIONS) for(const item of catalog(f)){
    const id=item.id,threshold=xpMilestone(f,id);
    const solo=modeAbilities({faction:f,abilities:[id]},'solo').includes(id);
    for(const n of [0,Math.max(0,threshold-1),threshold,threshold+1]){
      const player=item.universal?profile(99999,n):profile(n,99999);
      assert.equal(soloArsenal(player,'Diamonds',f).includes(id),solo&&n>=threshold,f+' '+id+' '+n);
    }
  }
});

test('unknown XP is starter-only, saved grants do not raise the enemy ceiling and rematches refresh XP',()=>{
  const player=profile(0);
  Object.assign(player.progression,{legacyUnlocks:{Diamonds:['iron']},founderCpPlaytest:true});
  const before=soloArsenal(player,'Diamonds','Boffin');
  assert.deepEqual(before,soloArsenal(undefined,'Diamonds','Boffin'));
  player.progression.factionXp.Diamonds=1000;player.progression.accountXp=2000;
  const after=soloArsenal(player,'Diamonds','Boffin');
  assert.deepEqual(before,['surveil','zombify','illegal-upgrade']);
  assert.ok(after.includes('overclock')&&after.includes('warp-world')&&!after.includes('advanced'));
  assert.deepEqual(soloArsenal({xp:2000,factions:{Diamonds:{xp:1000}}},'Diamonds','Boffin'),after);
});

test('engine enforces ordinary CP, universals and reactions independently of banked CP',()=>{
  const s=fixture('Boffin');
  for(const id of ['analysis','advanced','warp-world','boomerang','shield-breaker','annex']){
    assert.equal(e.buy(s,1,id),false);
    assert.equal(s.players[1].cp,20);
  }
  assert.ok(e.buy(s,1,'surveil'));
  assert.ok(e.buy(fixture('Verd',0,2000),1,'warp-world'));
  assert.equal(e.buy(fixture('Verd',1000,1999),1,'warp-world'),false);
  assert.ok(!fixture('Verd',0,3999).cfg.deckAbilities[1].includes('ghost'));
  assert.ok(!fixture('Verd',0,9999).cfg.deckAbilities[1].includes('reverse'));
});

test('Afton four/five-card straights and Sabotage cannot bypass unlocks in preparation',()=>{
  for(const xp of [1999,2000,9999,10000]){
    const s=fixture('Afton Down',xp);
    s.phase='prepare';s.players[1].hand=[3,4,5,6,7];
    assert.equal(e.canFullOffensive(s,1,4),xp>=2000);
    assert.equal(e.canFullOffensive(s,1,5),xp>=10000);
    assert.equal(soloOffensive(s,'career','recruit',()=>0),false);
    assert.equal(soloOffensive(s,'career','veteran'),xp>=2000);
  }
  for(const xp of [4000,4999,5000]){
    const s=fixture('Boffin',xp);s.phase='prepare';
    Object.assign(s.players[1],{ability:'advanced',reconPending:true,hand:[2,3,4,5,6]});
    assert.equal(e.canArmSabotage(s,1,2),xp>=5000);
  }
});

test('Recruit sometimes overlooks a legal play or purchase without touching the deal or score',()=>{
  const s=fixture('Verd'), p=s.players[1];
  s.phase='play';s.turn=1;p.hand=[2,6,9,14,5];
  const snapshot=structuredClone(s);
  const best=soloCard(s,'recruit',()=>0.99);
  assert.notEqual(soloCard(s,'recruit',()=>0),best);
  assert.deepEqual(s,snapshot);
  p.universalBlocked=[2,6,9,14];
  assert.equal(soloCard(s,'recruit',()=>0),5);
  s.phase='shop';
  chooseSoloCommand(s,'competitive','recruit',()=>0);
  assert.equal(p.pending,null);
  chooseSoloCommand(s,'competitive','recruit',()=>0.99);
  assert.equal(p.pending,'mutation');
  const v=fixture('Verd');
  chooseSoloCommand(v,'career','veteran',()=>0);
  assert.equal(v.players[1].pending,'mutation');
});

test('Collective Scout uses Recruit, explicit higher tiers use their threat rules, random keeps the picker',()=>{
  assert.equal(soloDifficulty('overpowered',e.ALIEN,'scout'),'recruit');
  for(const tier of ['swarm','invasion','extinction'])assert.equal(soloDifficulty('recruit',e.ALIEN,tier),'veteran');
  for(const style of ['recruit','veteran','overpowered'])assert.equal(soloDifficulty(style,'random','scout'),style);
});

test('live match setup binds the XP ceiling to both CP checks for every difficulty',()=>{
  const html=readFileSync('accounts-v070.html','utf8');
  assert.match(html,/deckAbilities:\[selectedIds,enemyAccess\],abilityAccess:\[playerAccess,enemyAccess\]/);
  assert.match(html,/style=soloDifficulty\(style,chosen,/);
  assert.match(html,/r=soloCard\(s,style\)/);
  assert.match(html,/soloOffensive\(s,mode,style\)/);
});

test('actual decision paths complete legal solo matches for all six factions and modes',()=>{
  for(const mode of ['career','competitive','practice'])for(const [i,faction] of DECK_FACTIONS.entries()){
    const opponent=DECK_FACTIONS[(i+1)%6];
    const result=simulateSolo({mode,faction,opponent,style:'recruit',xp:[0,500,1000,2000,5000,10000][i],seed:14000+i});
    assert.ok([0,1,-1].includes(result.winner));
  }
});

test('run browser match configuration for both menus, custom HP and each alien threat',()=>{
  const html=readFileSync('accounts-v070.html','utf8');
  const setup=html.slice(html.indexOf('const selectedIds=modeAbilities'),html.indexOf(';beginTrace(s,'));
  assert.ok(setup.endsWith('})'));
  for(const mode of ['career','competitive']) for(const life of [15,30])
  for(const style of ['recruit','veteran','overpowered']) for(const tier of e.alienTiers)
  for(const opponent of ['Boffin','Afton Down',e.ALIEN,'Crystalline']){
    const player=profile(1000,2000);
    const ctx={...e,mode,style,life,opponent,playerFaction:'Diamonds',deck:starter('Diamonds',player),
      profile:player,chosen:opponent,referralOwner:null,referralUnlocked:false,
      $:()=>({value:tier}),entitledDeck,modeAbilities,passiveAccess,soloArsenal,soloDifficulty};
    runInNewContext(setup,ctx);
    const {cfg}=ctx.s;
    assert.equal(cfg.life,life);
    assert.deepEqual(cfg.deckAbilities[1],cfg.abilityAccess[1]);
    assert.ok(cfg.deckAbilities[1].includes('warp-world'));
    assert.ok(!cfg.deckAbilities[1].includes('advanced'));
    assert.ok(!cfg.deckAbilities[1].includes('afton-straight-4'));
    if(opponent===e.ALIEN)assert.equal(cfg.alienTier,tier);
  }
});
