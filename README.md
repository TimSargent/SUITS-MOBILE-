# SUITS — Strategic Warfare (v0.3.0)
Private development prototype. Rules are experimental, not final collaborator approval.

## Play
Serve this folder with `python3 -m http.server 8000` and open `http://localhost:8000` in a browser. The game runs locally without dependencies. A private GitHub repository does not by itself provide a playable web URL.

## Test
Run `node test.mjs` with Node 18+ for deterministic checks and an exploratory 5,120-match tournament. The browser and tournament share engine.mjs.

## Rules
25 life, five rounds, five cards in hand, three alternating deployments. Existing faction bonuses apply. Score margin becomes damage, reduced by shield. Equal life at the final round is a draw. Each nonfinal round grants 5 CP to both players. One purchase per command phase; unspent CP carries forward. Effects last one round. Advanced technology is temporarily +8 score. No objective rewards, special rank powers, faction-specific upgrades, multiplayer or persistent progression yet. Bots use simple heuristics; adaptive and aggressor currently use the same policy. Do not treat tournament results as human balance evidence.
