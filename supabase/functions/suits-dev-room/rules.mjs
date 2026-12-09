export const LIVE_RULES = `SUITS live game reference, gameplay release 1.0.47:
- A typical match starts at 15 HP. Human factions each have a 13-rank deck, five-card opening hand, and zero CP. Each deploys three cards (unless a specific effect allows more); normally the engagement lead alternates. Keep undeployed cards, discard deployments, and refill for the next engagement. There are up to five engagements. Running out of HP loses; at the limit higher HP wins, equal HP draws.
- Cards 2–9 have printed value, 10/J/Q/K give 10, Ace gives 11. The loser takes one HP damage per point of score margin, less any shield. Ties do no damage. Human players normally earn five CP per completed nonfinal engagement.
- Diamonds +3 for the lower opening rank. Verd +1 per adjacent ascending step, capped naturally at +2 for three cards. Boffin +1 per adjacent descending step. Afton Down gets +2 per matching rank anywhere in the opposing deployment, capped at +3. These bonuses use rank, not point value.
- Small Straight: only an exact 2, 3, and 4 deployed in one engagement, any order, for +10 score; it stacks with faction and CP bonuses. No CP cost or round minimum. Live in solo and in new Social Warfare matches when both clients support it. It is not in Ranked. A hand containing those ranks is not itself an award. In an exact combinatorial model retaining the lowest two while playing the highest three in each of the first two engagements, 38.1% of round-three opening hands contain 2,3,4; this is a modeled availability, not a real-player rate.
- Solo playtest: Boffin Advanced Recon costs 10 CP. After refill and before deployment, see the enemy hand and choose one card to discard from each hand; no replacement draws. Second Chance unlocks after three standard Career matches, wins, losses, or draws. In solo for any human faction, if an opponent makes you discard a card, you may spend a 2 still in your hand to recover that card immediately, no CP. It does not apply to your own discards. Social and Ranked keep plain Advanced Recon and do not have Second Chance.
- Infiltration: Afton Down only in solo and newly started online matches, 10 CP, round 3+, only when the opponent leads. It is available without an XP unlock. Online matches started before this release keep their previous rules. On an eligible reply, deploy the qualifying 2 in exchange for the enemy card that just landed; the scoring uses the cards after the swap. It is distinct from Small Straight and Full Offensive. Full Offensive is an unlockable solo tactic: 10 CP, round 3+, requires a five-card straight before first deployment, then plays all five.
- Career recruits get their faction passives but don't buy CP powers. Veteran or stronger human-faction bots can buy and use CP powers. The Alien Collective can be your faction or your opponent in Career and solo Competitive. The player uses the original Scout deck: seven 6-point Drones, five 8-point Demons, and one 3-point Queen. Three deployed Drones grant one extra deployment; the Queen draws a card and immediately lets you deploy again. These effects can stack. The Collective has no CP shop and is not playable in online PvP. Alien AI opponents still have separate difficulty tiers. Standard matches as the Collective earn progression and are logged by faction.
- Predator is an opt-in solo playtest faction, playable on either side in Career and solo Competitive, not Random or PvP. It gets exactly two deployments and uses printed values: six 12s, three 13s, two 14s, one 15, one 16. Each deployed card on its side gains +1 per consecutive round lost. Winning or tying resets the streak. Deployed Predator cards cannot be discarded by the opponent, but Infiltration can swap them because both cards stay deployed. Hand discards and normal round cleanup still work. Predator has no CP shop and earns normal solo progression at standard HP.
- Verd All In: human-only playtest in solo Career and Competitive, no CP. From round 3, on your turn before your first play, explicitly confirm with a three-card combination worth at most 10 base points available in hand. Commit to a qualifying trio and add +15 round score instead of Small Straight. Normal faction scoring and shields still apply. If the opponent survives the engagement, you immediately lose the match, even if you won the round on score. Cannot combine with Full Offensive or armed Infiltration. Standard solo logs record the bonus and result, but the dashboard does not count All In attempts yet.
- Solo signature patterns (Career and solo Competitive, no CP, from round 1): Verd Spore Bloom requires playing 3, 5, 7 in that exact order and grants one extra card next round (stacks with Rapid Growth). Boffin Countdown Protocol requires playing 6, 4, 2 in that exact order and blocks up to 3 damage in that same round. Holding the cards or playing out of order is not enough. These effects reward actual deployment order, even if a card changes sides later. Normal faction scoring still applies. Standard solo round logs record both patterns. Online PvP is unchanged.
- Hive Interference: in solo, an Alien Collective player or AI that deploys at least two Demons in an engagement automatically caps the opponent’s CP award at 3 instead of 5, on a win, loss, or tie. It never takes banked CP, does not stack with itself, and has no effect against factions that don't earn CP or on a round that ends the match. Standard solo logs record actual reductions.
- Social Warfare is unrated; Ranked changes skill independent of Career XP. Confirmed Leave Match is an immediate loss. A supported disconnect is a loss after a 60-second reconnect window if the other player stays. Both leaving is not an automatic win.
- Scoreboard totals count recorded matches, not distinct people. PvP results include forfeits. Small Straight telemetry counts awarded combinations in saved solo round logs and new Social records, not hands holding the cards. Incomplete/unsynced games may be missing.
`;
export function quickAnswer(question, s) {
  const q = question.toLowerCase().replace(/[–—]/g,'-').trim();
  const combo = /small straight|2\s*[-, /]\s*3\s*[-, /]\s*4/.test(q);
  const cite = '\n\nSource: live SUITS rules.';
  const stats = '\n\nSource: SUITS match records as of '+s.asOf.slice(0,10)+' UTC.';
  if (combo && /anyone|how many|used|awarded|won|win a round|logged|stats/.test(q))
    return 'The logs show '+s.smallStraightAwards+' Small Straight awards. '+s.smallStraightRoundWins+' of those scored higher than the opponent that round. This counts logged deployments, not opening hands.'+stats;
  if (combo) return 'Deploy exactly 2, 3, and 4 in the same engagement, in any order, for +10 score. It stacks with faction and CP bonuses. It is on in solo and updated Social matches, but not Ranked.'+cite;
  if (/player count|new players|how many.*(players|accounts|signups)|sign.?ups/.test(q))
    return s.verifiedAccounts+' verified accounts and '+s.claimedNames+' claimed screen names. These are account totals, not the number online.'+stats;
  if (/hive interference|(?:suppress|jam).*cp|two demons|2 demons/.test(q))
    return 'In solo, the Alien Collective triggers Hive Interference by deploying at least two Demons. The opponent earns 3 CP instead of 5 after that round, even on a tie. Banked CP is unchanged. It has no effect when no CP is awarded.'+cite;
  if (/spore bloom|countdown protocol|signature (?:combo|pattern)/.test(q)) {
    if (/how many|win rate|attempts|stats/.test(q))return 'Standard solo matches log the signature patterns from v1.0.45, but this dashboard does not count them yet.'+cite;
    return 'In solo, Verd plays 3 → 5 → 7 for Spore Bloom: one extra card next round. Boffin plays 6 → 4 → 2 for Countdown Protocol: block up to 3 damage that round. Play all three in order. These are automatic, no CP required.'+cite;
  }
  if (/\ball[ -]in\b/.test(q)) {
    if (/how many|win rate|attempts|stats/.test(q))return 'Standard solo matches log All In attempts and results from v1.0.44, but this dashboard does not count them yet.'+cite;
    return 'As Verd, from round 3, confirm All In before your first play when you hold three cards worth 10 or less. The three cards gain +15 total score instead of Small Straight. Shields and faction bonuses still work. If the opponent survives, you lose the match. Solo only, no CP.'+cite;
  }
  if (/predator/.test(q)) {
    if (/match count|win rate|recorded|stats|how many.*(?:games|matches|wins)/.test(q)) {
      const tally=s.soloByFaction?.find(x=>x.faction==='Predator');
      return (tally?.matches??0)+' recorded solo matches played as Predator, with '+(tally?.wins??0)+' wins. This excludes matches against Predator as the AI opponent.'+stats;
    }
    return 'Pick Predator as your faction or opponent in Career or solo Competitive. Deploy two cards. Each gets +1 for every consecutive round you lost, and a win or tie resets it. Opponents can discard Predators from your hand or swap deployed cards, but cannot discard a deployed Predator.'+cite;
  }
  if (/mimic|crystalline|crystal|human.*alien|alien.*human/.test(q)) {
      if (/match|win|stat|record|played|rate|result/.test(q)) {
        if (/human.*alien|alien.*human/.test(q)) return (s.soloBySideMatchup||[]).filter(x=>x.side!==x.enemy).map(x=>x.side+' vs '+x.enemy+': '+x.matches+' matches, '+x.wins+' wins').join('; ')+stats;
        return (s.soloByFaction||[]).filter(x=>/mimic|crystal/i.test(x.faction)&&(!/mimic/.test(q)||/mimic/i.test(x.faction))&&(!/crystal/.test(q)||/crystal/i.test(x.faction))||/mimic/.test(q)&&/crystal/.test(q)&&/mimic|crystal/i.test(x.faction)).map(x=>x.faction+': '+x.matches+' recorded solo matches, '+x.wins+' wins').join('; ')+stats;
      }
      return 'Mimics and Crystalline are independent alien factions tracked separately from Alien Collective. Mimics copy the second enemy deployment and exchange once successfully per engagement; Crystalline starts with six 7s, five 8s, one 10 and one 12, and retained cards grow +2 per round up to +6.'+cite;
  }
  if (/\balien|collective|drone swarm/.test(q)) {
    if (/how many|match count|win rate|recorded|stats/.test(q)) {
      const tally=s.soloByFaction?.find(x=>x.faction==='Alien Collective');
      return (tally?.matches??0)+' recorded solo matches played as the Alien Collective, with '+(tally?.wins??0)+' wins. This excludes matches against the Collective as an AI opponent.'+stats;
    }
    return 'The Alien Collective is playable in Career and solo Competitive: choose it under Your faction. Three Drones grant an extra deployment; the Queen draws a card and lets you deploy again immediately. The player uses the Scout deck with no CP shop. It is not playable in online PvP.'+cite;
  }
  if (/(how many|match count|match totals|how much).*(match|play)|how many.*(games|results)/.test(q)) {
    const f=s.founders.find(x=>q.includes(x.name.toLowerCase()));
    return (f ? f.name+': '+f.soloMatches+' recorded solo matches and '+f.multiplayerResults+' finished multiplayer results.' : s.soloMatches+' recorded solo matches ('+s.soloLast7Days+' in the past seven days) and '+s.multiplayerResults+' finished multiplayer results ('+s.multiplayerForfeits+' forfeits or disconnects).')+stats;
  }
  if (/second chance|advanced recon/.test(q))return 'In solo, Boffin Advanced Recon costs 10 CP: see the enemy hand after the draw and choose one discard from each hand, with no replacement draws. After three standard Career matches, any human faction can use Second Chance: trade a 2 still in hand to recover a card the opponent just discarded. No CP cost. Social and Ranked are unchanged.'+cite;
  if (/infiltration|swap.*2|2.*swap/.test(q))return 'Infiltration is Afton Down’s faction special and costs 10 CP, with no XP unlock. From round 3 onward when the opponent leads, deploy an eligible 2 on your reply to swap it with the enemy card that just landed.'+cite;
  if (/bot|\bai\b|recruit|veteran/.test(q))return 'Career AI uses faction scoring bonuses even on Recruit. On Veteran and up, the human-faction AI can also buy and use CP abilities. The Alien Collective uses its own innate effects.'+cite;
  if (/disconnect|feit|leave match/.test(q))return 'Confirming Leave Match awards the opponent a win immediately. A supported disconnect gives a 60-second window to rejoin if the other player stays.'+cite;
  if (/faction.*bonus|faction.*score/.test(q))return 'Diamonds gets +3 for the lower opening rank. Verd gets +1 per adjacent ascending step, Boffin gets +1 per descending step, and Afton Down gets +2 for each matching opposing rank, capped at +3.'+cite;
  return 'AI chat is not connected yet. Quick answers are available for match totals, signup totals, Small Straight, Infiltration, faction bonuses, and Career AI.';
}
