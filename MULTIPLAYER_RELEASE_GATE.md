# Multiplayer release gate
Every gameplay or backend release must pass regression tests, production readiness, and a two-player smoke match before being marked verified. A GitHub push alone is not a release sign-off.

## Automated
- `node --test scripts/production-health.test.mjs arsenal-ownership-v1116.test.mjs pvp-clock-v1087.test.mjs pvp-proceed-v1094.test.mjs`
- `node scripts/check-production-multiplayer.mjs` checks the deployed edge function, its service-role reads (including the exact columns that broke challenge acceptance on December 9), and rejection of unauthenticated lobby requests. No real profiles are returned or modified.
- Workflow: Multiplayer production readiness. A failed check is a release blocker. Workflow does not currently enforce branch protection or prevent independently deployed changes.

## Required real-device checklist
Use two consenting test accounts in Social Warfare, not ranked.
- [ ] Both devices can sign in, appear online and challenge/accept.
- [ ] Both see the same turn, score and health; each can see only its own hand except legal reveals.
- [ ] Owned ability is usable when CP permits; unowned ability cannot be purchased in combat.
- [ ] Complete a round, both proceed, use command phase, reconnect and finish a match.
- [ ] Verify timers, inactive-player behavior, match result and no duplicate reward.
- [ ] Record build, date, devices, match ID and result in release notes or issue.
- [ ] Inspect production edge logs for new 5xx or database permission errors.

Do not mark full multiplayer parity verified until the shared-engine server adapter is integrated and tested. This health probe is not a full match test. For automated live match tests, use dedicated isolated test accounts and a separate test environment or explicit test-match exclusion from production analytics.
