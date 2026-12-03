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
