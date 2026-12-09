# SUITS — Strategic Warfare v0.3.1
Experimental mobile prototype. Play at https://timsargent.github.io/SUITS-MOBILE-/ once Pages deploys.

## Local play
Run `python3 -m http.server 8000` and open localhost:8000. The current browser uses engine-v031.mjs; engine.mjs preserves v0.3.0.

## Rules
25 HP, 5 rounds, 5-card hands, three deployments, existing faction bonuses, 5 CP after nonfinal rounds. One purchase per intermission, with unspent CP carried forward. All 20 faction abilities are defined in engine-v031.mjs. Purchases activate after refill and are revealed together. Targeted preparation occurs before deployment; surveillance samples the final prepared hand. Revealed ranks disappear from intel when played. Healing is capped at starting HP. Recall may retrieve only a card still in discard after refill. Rank powers and multiplayer remain disabled.

## Tests
Run `node test.mjs` for 20 ability smoke checks and 5,120 exploratory bot matches. Tests are committed, not yet executed. Bots are heuristic, not optimal or human-equivalent. Balance is experimental. The compact battlefield may still scroll on small screens, especially the command center.

### v1.0.12 playtest

The live game and Training Academy use 1 damage per point of score difference, minus shields (minimum 0). Standard starting HP stays at 15. The updated online match server applies the new rule to newly started matches; previously started matches keep their original damage rule.


### v1.0.16: Alien Collective PvE
Open **Play Career** and select **Alien Collective · PvE** as the opponent. Career opens with Diamonds and a random opponent, which can include the Collective. The alien deck has seven 6-point Drones, five 8-point Demons, and one 3-point Queen. Three deployed Drones unlock one more slot; Queen draws a card and immediately lets the Collective deploy again. Both effects can trigger once per engagement and stack, up to five cards. Alien PvE uses the usual starting HP and 1:1 scoring without a human faction bonus or CP shop. Player-versus-player and Competitive keep the four human factions.

### v1.0.17: Infiltration
Spend 10 CP on Infiltration in the intermission before an engagement in Round 3 or later that your opponent leads. A 2 in your hand after the pre-round refill arms the operation; no 2 refunds the CP. Use the separate **Swap your 2** button immediately after an opposing deployment. Your 2 and that card exchange board positions for scoring only, then return to their owners' discard piles. The operation works in solo, including versus the aliens. Both players need the updated multiplayer client when starting a new online match.

### v1.0.42: Playable Alien Collective
Choose **Alien Collective** under **Your faction** in Career or solo Competitive. The player uses the original Scout deck and its extra deployments, with no CP shop. Opponent threat tiers are independent, and mirror games are available by choosing the Collective on both sides. Standard matches log Alien Collective as the played faction and earn normal progression. Online multiplayer remains unchanged.

### v1.0.43: Predator playtest
Choose **Predator** as your faction or opponent in Career or solo Competitive. The deck contains six 12s, three 13s, two 14s, one 15, and one 16. Deploy two per round using printed values. Each card on your side gains +1 per consecutive round lost; a win or draw resets the streak. Opponent effects cannot discard a deployed Predator. Hand discards and Infiltration swaps remain legal, and deployed cards still enter their owner's discard during cleanup. The playtest has no CP shop for this faction. Predator is not in the Random pool or online PvP. Standard solo matches earn XP and log Predator as a separate faction.

### v1.0.44: Verd All In
In Career and solo Competitive, Verd can activate **All In** from round 3 at no CP cost, on its turn before its first deployment, if it can deploy three cards worth 10 or less. Confirming commits the match and enables only plays that can finish a qualifying trio. Add +15 score instead of Small Straight. Regular faction scoring and shields still apply. If the opponent survives the engagement, Verd loses the match immediately. All In cannot be combined with Full Offensive or an armed Infiltration. AI and online PvP do not activate it. Standard solo records include the All In score and whether the attempt succeeded.

### v1.0.45: Ordered faction signature combos
In solo Career and Competitive, deploy **3 → 5 → 7** as Verd for **Spore Bloom** (draw one extra card next round, stackable with Rapid Growth), or **6 → 4 → 2** as Boffin for **Countdown Protocol** (block up to three damage in the current round). The sequence uses the cards you actually deployed, in order. Neither costs CP or replaces the usual faction scoring. Holding the ranks, playing the ranks out of order, or using them on a different faction does not qualify. Both are recorded in standard solo match logs. Online multiplayer is unchanged.

### v1.0.46: Afton Down owns Infiltration
Afton Down is the only faction that can buy and use Infiltration in solo and newly started online matches. It still costs 10 CP, needs an opponent-led engagement from round 3 onward, and requires a 2 after the pre-round draw. No XP unlock required. Online matches already underway keep their existing rules.

### v1.0.47: Hive Interference
In solo Career and Competitive, deploy two or more Demons as the Alien Collective to cap the opponent’s CP award after that engagement at 3 instead of 5. A win, loss, or tie can trigger it. Banked CP is untouched, three Demons do not stack the effect, and no reduction applies to factions that earn no CP or to engagements that end the match. Works for the Collective on either side and is recorded in standard solo match logs. Online multiplayer is unchanged.

### v1.0.48: Account-scoped CP playtest access
Account-granted playtest access enables the current Arsenal catalog dynamically, including future CP unlocks for the selected faction. It does not spend XP or change ownership of earned upgrades, faction eligibility, or CP prices during a match. The database preserves the grant when older devices sync and other accounts retain normal progression.


## Release history (v1.1.14 onward)

- [Player changelog](CHANGELOG.md) and [complete development log](DEVELOPMENT_LOG.md).
- For every version bump, add a player-facing entry to `release-notes-authored.json`, update the latest release in the patch-notes module, and run `node scripts/generate-history.mjs` from a full repository checkout. Commit the generated history with release changes when practical. The history workflow also regenerates after pushes to main. It archives commit subjects and creates a generic version entry when authored notes are absent; do not infer player-facing changes from internal commits.
- GitHub commits are not deployment receipts. Earlier repositories and unrecorded prototypes are outside this history.
