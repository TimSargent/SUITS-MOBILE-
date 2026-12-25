// node scripts/simulate-solo-xp.mjs [seeds per pairing] [difficulty] [XP] [mode]
// Example: node scripts/simulate-solo-xp.mjs 20 recruit 0 career
import assert from 'node:assert/strict';
import * as e from '../suits-core.mjs';
import {DECK_FACTIONS, starter, modeAbilities} from '../deck-loadouts-v1156.mjs';
import {xpMilestone, xpForAbility} from '../faction-progression-v1221.mjs';
import {beginTrace} from '../match-replay-v1075.mjs';
import {chooseSoloUniversal,commandAssessment} from '../stratos-command-v1204.mjs';
import * as livePolicy from '../solo-stratos-v1231.mjs';
import {discardChoices} from '../universal-abilities-v1155.mjs';
import {pathToFileURL} from 'node:url';

function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Simple learner proxy: no CP, generally plays high, sometimes chooses at random.
// Keep its decisions, the deal, and Stratos on independent random streams.
export function simulateSolo({faction, opponent, mode, style, xp, seed, policy=livePolicy, player='learner', life, alienTier='scout'}) {
  const deal = random(seed), ai = random(seed ^ 0xab16ce), human = random(seed ^ 0x81b302);
  const profile = {progression:{accountXp:xp, factionXp:{[faction]:xp}}};
  const selected = modeAbilities(starter(faction,profile),'solo');
  const access = policy.soloArsenal(profile,faction,opponent);
  const rules = {...e.standardRules(), universal:true, crystalCP:true, reckoning:true, combatReactions:true,
    life:life??(mode==='practice'?25:15), alienTier, deckAbilities:[selected,access],
    abilityAccess:[selected,access], shareTheWealthAccess:[false,false],
    undyingRootsAccess:[faction==='Verd',false], verdDiscardAccess:[faction==='Verd',false]};
  const s = e.start([faction,opponent],rules,deal);
  const setup = mode==='practice'?'career':mode;
  const tactical=player==='tactical';
  const proxyCommand=()=>{
    const p=s.players[0];
    if(!p.cp)return;
    const {choice}=commandAssessment(s,0);
    if(choice&&e.buy(s,0,choice))return;
    for(const a of e.shopFor(p.faction,s.cfg).filter(a=>selected.includes(a.id)&&a.cost<=p.cp).sort((a,b)=>b.cost-a.cost)){
      if(['regen','restore','ascend'].includes(a.id)&&p.life===s.cfg.life)continue;
      if(e.buy(s,0,a.id))return;
    }
    if(selected.includes('illegal-upgrade')){
      const slots=discardChoices(p,'illegal-upgrade',e.universalDiscardPool(s,0)).sort((a,b)=>e.value(b.rank)-e.value(a.rank)).slice(0,2).map(x=>x.slot);
      e.buy(s,0,'illegal-upgrade',slots);
    }
  };
  beginTrace(s,'simulation');
  let steps=0;
  while (s.phase!=='end') {
    assert.ok(++steps<180,'stalled '+JSON.stringify({faction,opponent,mode,style,xp,seed}));
    if (s.phase==='resolve') assert.ok(e.beginCommand(s));
    else if (s.phase==='shop') {
      if(tactical)proxyCommand();
      policy.chooseSoloCommand(s,setup,style,ai);
      assert.ok(e.next(s,deal));
    } else if (s.phase==='prepare') {
      if (s.discardReaction) {
        const {side,rank}=s.discardReaction;
        assert.ok(e.resolveSecondChance(s,side,(side===1||tactical)&&e.canUseSecondChance(s,side)&&e.value(rank)>2));
      } else if (e.nextRecon(s)!==null) assert.ok(e.botRecon(s,e.nextRecon(s)));
      else {
        if(tactical){e.botPrepare(s,0,deal);if(setup==='career'&&e.canFullOffensive(s,0))e.activateFullOffensive(s,0);}
        e.botPrepare(s,1,deal);
        policy.soloOffensive(s,setup,style,ai);
        assert.ok(e.ready(s,deal));
      }
    } else if (s.reactionPending) assert.ok(e.botReaction(s));
    else if (s.universalPending) assert.ok(chooseSoloUniversal(s,s.universalPending.side));
    else if (s.symbiosisPending) assert.ok(e.botSymbiosisSacrifice(s));
    else if (s.undyingRootsPending) assert.ok(e.botUndyingRoots(s));
    else if (s.sabotagePending) {
      const side=s.sabotagePending.target;
      assert.ok(e.chooseSabotageDiscard(s,side,e.botSabotageSlot(s,side)));
    } else if (s.turn===1) {
      if (setup==='career'&&e.infiltrationTarget(s,1)) assert.ok(e.useInfiltration(s,1));
      else assert.ok(e.play(s,1,policy.soloCard(s,style,ai),deal));
    } else {
      const p=s.players[0], legal=p.hand.filter(r=>e.canDeployRank(p,r));
      const rank=tactical?e.botCard(s,0,'adaptive'):human()<0.20?legal[Math.floor(human()*legal.length)]:legal.sort((a,b)=>e.value(b)-e.value(a))[0];
      assert.ok(e.play(s,0,rank,deal));
    }
  }
  const spends=s.trace.events.filter(x=>x.side===1&&['purchase','tactic','reaction'].includes(x.kind)&&x.cost>0);
  for (const event of spends) {
    // The replay stores straight cost, while the actual length lives on the active player.
    const id=opponent==='Afton Down'&&event.ability==='full-offensive'?
        'afton-straight-'+(event.cost===10?5:4):event.ability.replace(/^reverse-.*/, 'reverse');
    const milestone=xpMilestone(opponent,id);
    assert.ok(access.includes(id)&&milestone!==null&&milestone<=xpForAbility(profile,faction,id),JSON.stringify(event));
  }
  assert.ok([0,1,-1].includes(s.winner));
  return {winner:s.winner,spends:spends.length,hp:s.players.map(p=>p.life),round:s.round};
}
export function series(count,style,xp,mode) {
  let wins=0,losses=0,draws=0,spends=0;
  for (const [i,faction] of DECK_FACTIONS.entries()) for (const [j,opponent] of DECK_FACTIONS.entries()) {
    for (let k=0;k<count;k++) {
      const seed=Math.imul(1+i*6+j+k*36,2654435761)>>>0;
      const result=simulateSolo({faction,opponent,style,mode,xp,seed});
      if(result.winner===0) wins++;
      else if(result.winner===1) losses++;
      else draws++;
      spends+=result.spends;
    }
  }
  return {style,xp,mode,wins,losses,draws,spends};
}
if (process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [count='10',style='recruit',xp='0',mode='career']=process.argv.slice(2);
  console.log(series(Number(count),style,Number(xp),mode));
}
