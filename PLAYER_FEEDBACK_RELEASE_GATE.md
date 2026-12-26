# Player feedback release gate (v1.2.33 candidate)

This feature is staged on the isolated `playtester-intro-v1233-test` branch. Do not publish the client before the server can accept submissions. No production database or deployed function was changed during development.

## Implemented

- Play main-menu heading has a one-tap **Submit Feedback** button (not a new tab).
- Dialog accepts a category, short title and details; attaches the signed-in account's callsign and reported game build. A successful receipt is required before displaying confirmation.
- A network retry reuses a client submission UUID; server-side account locking plus a unique index prevents duplicate delivery and caps reports at ten per account in a rolling 24 hours.
- The eighth introduction slide illustrates the actual Play heading/button and the form's **Send Feedback** action. The preceding thank-you slide includes a forward-looking promise of special edition card art created by real artists and CP abilities exclusive to playtesters. Actual reward entitlements, commissioned artwork and ability design are not part of this UI release. Existing completion flags and training handoff are unchanged.
- The existing private Dev Room remains gated. Player Feedback is a separate newest-first, paginated inbox, not part of the internal change-request queue. Feedback is plain text, not fed into the Dev Room AI. No attachments or player-facing access to other reports.

## Deployment order (requires release approval)

1. Compare the current production `suits-dev-room` function and repository head with this candidate. Do not overwrite later work. The previous live function was checked against the base and matched all six original source files.
2. Apply `supabase/migrations/20261226002117_suits_player_feedback.sql` to the intended database. Confirm table RLS is enabled, anonymous/authenticated cannot use the private schema or call either RPC, and the service role has the intended SELECT/INSERT and procedure EXECUTE permissions. Use a separate development database if available; do not run test writes against production without permission.
3. Deploy the updated `suits-dev-room` function with all unchanged dependencies plus `player-feedback.mjs` and `player-feedback-contract-v1233.mjs`. Retain its current JWT verification settings and secrets. Verify it recognizes both new actions, while existing developer actions still reject ordinary accounts.
4. Test with an authorized ordinary playtest account: send one clearly labeled test report, repeat the same client ID, check exactly one receipt, and confirm that the ordinary account cannot list the inbox or use developer actions. Open the inbox as an actual approved developer and confirm the report is visible, including callsign, category, text, time and build. Clean up any test-only report with authorization. Check the Supabase advisors.
5. Run `first-login-intro-v1220.browser.mjs` and `ipad-welcome-v1224.browser.mjs` in chromium/WebKit at the included phone and tablet sizes. Verify both slides, skip, training handoff, the Play-heading button, form, failed/retried report, and success confirmation. The browser binaries are missing from the current local executor, so these visual checks are explicitly pending.
6. Bump the public version from v1.2.32, publish matching cache keys and authored patch notes, and follow the usual release and history workflow. Confirm the production client serves the new menu and the Dev Room inbox. The test candidate keeps the existing public version until rollout.

## Local verification

```sh
node --test first-login-intro-v1220.test.mjs player-feedback-v1233.test.mjs player-feedback-endpoint-v1233.test.mjs
node --test *.test.mjs scripts/*.test.mjs supabase/functions/suits-pvp/*.test.mjs
```

The endpoint test invokes the actual Edge Function handler with mocked authentication/SQL responses; it is not a live database test. No Supabase development branch currently exists. Local PostgreSQL is unavailable, so SQL execution and actual browser rendering are release gates rather than claimed successes.
