# Veteran precision playtest (candidate v1.2.31)

Based on live v1.2.30, main f054154827a49308101f6c46cfa92ef9f27e6700. Isolated branch only; not deployed.

At 18% of eligible Veteran card decisions, choose another legal card whose printed/effective attack value differs in the less favorable direction by at most three points. Warp World reverses the direction. No change to Recruit, OP, explicit higher Collective threat tiers, ability selection, XP entitlements, combat reactions, deck composition or PvP.

All 36 ordered faction pairings, including mirror matchups, were run using equal seeds for each policy. The tactical player is a heuristic using public card and ability decisions, not a human player. The per-pair seed is identical at game start; subsequent play may change the number of draws.

| Scenario | Paired seeds | Original W/L/D | Candidate W/L/D | Original win % | Candidate win % |
|---|---:|---:|---:|---:|---:|
| career (10,000 XP) | 360 | 92/256/12 | 110/239/11 | 25.6% | 30.6% |
| competitive (2,000 XP) | 180 | 62/115/3 | 70/104/6 | 34.4% | 38.9% |
| practice (1,000 XP) | 180 | 84/94/2 | 85/91/4 | 46.7% | 47.2% |
| Total | 720 | 238/465/17 | 265/434/21 | 33.1% | 36.8% |

Simulation commands:

```sh
node scripts/compare-veteran-precision.mjs 10 10000 career tactical
node scripts/compare-veteran-precision.mjs 5 2000 competitive tactical
node scripts/compare-veteran-precision.mjs 5 1000 practice tactical
node --test *.test.mjs scripts/*.test.mjs supabase/functions/suits-pvp/*.test.mjs
```

Full local regression: 734 passed, 0 failed. Live authenticated browser play has not been performed on the candidate. Existing analytics policy tag is unchanged on the test branch; separate the policy tag at release so pre/post results can be tracked.
