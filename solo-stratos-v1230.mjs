// Shared by Career, Competitive, their custom-HP variants and the simulation harness.
import {ALIEN, CRYSTALLINE, DEMON, SWARM, INFILTRATION, usesCP, buy, value,
  canDeployRank, botCard, raceBotCard, chooseAlienCard, universalShop, universalDiscardPool,
  canFullOffensive, activateFullOffensive} from './suits-core.mjs';
import {isNewRace} from './new-races-v1109.mjs';
import {chooseCard, chooseBuy} from './ai-v1105.mjs';
import {cardAgainstAsymmetricDeck} from './solo-ai-v1043.mjs';
import {commandAssessment, reactionReserve} from './stratos-command-v1204.mjs';
import {abilityAllowed} from './adaptive-arsenal-v1105.mjs';
import {cpPrice} from './cp-economy-v1122.mjs';
import {discardChoices, effectTagged, distinctCombatChoices, warpActive} from './universal-abilities-v1155.mjs';
import {catalog, modeAbilities} from './deck-loadouts-v1156.mjs';
import {xpForAbility, xpMilestone} from './faction-progression-v1221.mjs';

// Freeze earned XP at kickoff. A founder grant or legacy purchase isn't earned XP.
// Look up the threshold on the bot's faction, and the balance on the player's.
export function soloArsenal(profile, playerFaction, opponent) {
  const abilities = catalog(opponent).map(a => a.id);
  return modeAbilities({faction:opponent, abilities}, 'solo').filter(id => {
    const threshold = xpMilestone(opponent, id);
    return threshold !== null && xpForAbility(profile, playerFaction, id) >= threshold;
  });
}

// Manually selecting the Collective replaces the difficulty picker with threat levels.
// A random opponent always keeps the difficulty the player chose.
export function soloDifficulty(style, chosen, tier) {
  if (chosen !== ALIEN) return style;
  return tier === 'scout' ? 'recruit' : 'veteran';
}

export function soloCard(s, style, rng = Math.random) {
  const p = s.players[1], foe = s.players[0];
  const legal = distinctCombatChoices(p.hand.filter(r => canDeployRank(p, r)),1);
  if (legal.length < 2) return legal[0];
  let rank;
  try {
    if (s.cfg.universal && (warpActive(s.players) || p.hand.some(r=>effectTagged(r,1)) || p.universalBlocked?.length))
      rank = botCard(s, 1, style);
    else if (isNewRace(p) || isNewRace(foe)) rank = raceBotCard(s, 1, style);
    else if (p.faction === ALIEN) rank = chooseAlienCard(s, 1);
    else if (!usesCP(p) || !usesCP(foe)) rank = cardAgainstAsymmetricDeck(s, 1, style);
    else rank = chooseCard(s, 1, style, rng);
  } catch (error) {
    console.warn('AI fallback', error);
  }
  if (!legal.includes(rank)) rank = botCard(s, 1, style);
  if (!legal.includes(rank)) rank = legal[0];
  // Recruit can over-save strong cards, especially growing crystals. Preserve all
  // deployment restrictions and never spend a mistake on an identical rank.
  const misplay = p.faction === CRYSTALLINE ? 0.85 : p.faction === 'Diamonds' ? 0.78 : 0.60;
  if (style === 'recruit' && rng() < misplay) {
    const others = legal.filter(r => r !== rank);
    if (!warpActive(s.players) && (p.faction === CRYSTALLINE || (p.faction === 'Diamonds' && rng() < 0.35)))
      return others.sort((a,b) => value(a) - value(b))[0];
    return others[Math.floor(rng() * others.length)];
  }
  return rank;
}

export function soloOffensive(s, mode, style, rng = Math.random) {
  if (mode !== 'career' || !canFullOffensive(s, 1)) return false;
  if (style === 'recruit' && rng() < 0.50) return false;
  return activateFullOffensive(s, 1);
}

export function chooseSoloCommand(s, mode, style, rng = Math.random) {
  const bot = s.players[1];
  if (!s.cfg.abilityAccess[1].length || !bot.cp) return;
  // Recruit sometimes banks CP even with a useful purchase available.
  if (style === 'recruit' && rng() < (bot.faction === CRYSTALLINE ? 0.80 : 0.50)) return;
  const reserve = reactionReserve(s, 1);
  const forecast = bot.faction === CRYSTALLINE || (bot.cp - reserve >= 6 &&
    ['warp-world', 'boomerang'].some(id => abilityAllowed(s, 1, id)));
  const decision = forecast ? commandAssessment(s, 1) : {reserve};
  function purchase(id, slots) {
    if (!abilityAllowed(s, 1, id)) return false;
    const trial = structuredClone(s);
    if (!buy(trial, 1, id, slots) || trial.players[1].cp < decision.reserve) return false;
    return buy(s, 1, id, slots);
  }
  function plannedBuy() {
    const level = !usesCP(s.players[0]) && style === 'overpowered' ? 'legendary' : style;
    const id = chooseBuy(structuredClone(s), 1, level, rng);
    return id && purchase(id);
  }
  if (decision.choice && purchase(decision.choice)) return;
  if (bot.faction === ALIEN) {
    if (bot.cp >= 4 && bot.hand.filter(r => r !== DEMON).length >= 2) purchase(SWARM);
    return;
  }
  if (bot.faction === CRYSTALLINE) {
    const options = universalShop(s, 1).filter(a => a.available && abilityAllowed(s, 1, a.id));
    for (const id of ['illegal-upgrade', 'zombify']) {
      if (decision.warp > 0 && id === 'illegal-upgrade') continue;
      if (!options.some(x => x.id === id)) continue;
      const slots = discardChoices(bot, id, universalDiscardPool(s, 1))
        .sort((a,b) => value(b.rank) - value(a.rank)).slice(0, id === 'zombify' ? 1 : 2).map(x => x.slot);
      if (purchase(id, slots)) return;
    }
    return;
  }
  if (!usesCP(bot)) return;
  if (bot.faction === 'Afton Down') {
    const foe = s.players[0], missing = s.cfg.life - bot.life;
    if (mode === 'career' && bot.hand.includes(2) && purchase(INFILTRATION.id)) return;
    if (bot.cp >= cpPrice(s.cfg, 'assassin', 15) && purchase('assassin')) return;
    if (bot.cp >= cpPrice(s.cfg, 'restore', 10) && missing >= 5 && purchase('restore')) return;
    if (bot.cp >= 3 && [ALIEN, 'Boffin', 'Verd', 'Afton Down'].includes(foe.faction) && purchase('countermeasure')) return;
    if (bot.cp >= 4 && purchase('harmony')) return;
    if (missing >= 2) purchase('regen');
    return;
  }
  if (bot.faction === 'Boffin' && abilityAllowed(s, 1, 'advanced') && !s.botTriedAdvancedRecon) {
    const arm = abilityAllowed(s, 1, 'systems-sabotage') && s.cfg.systemsSabotage[1] &&
      bot.hand.includes(2) && s.round < s.cfg.rounds;
    const cost = cpPrice(s.cfg, 'advanced', 10) + (arm ? cpPrice(s.cfg, 'systems-sabotage', 3) : 0);
    if (bot.cp >= cost && purchase('advanced')) s.botTriedAdvancedRecon = true;
    else if (s.round === s.cfg.rounds) plannedBuy();
    return;
  }
  plannedBuy();
}
