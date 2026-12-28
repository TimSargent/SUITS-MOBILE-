# SUITS traffic and acquisition analytics v2
Additive, optional first-party analytics; no game balance changes.

## Release sequence
1. Run Traffic analytics v2 CI (including the disposable PostgreSQL fixture) and the standard regression suite on the isolated branch.
2. After owner deploy approval, apply supabase/traffic-analytics-v2.sql to production via approved Supabase migration workflow, verify RPC permissions and smoke-test with controlled traffic; do not run the fixture on production.
3. Publish the approved client from the tested release base. The v1 endpoint remains available for cached clients. The v2 client intentionally does not send unclassified fallback traffic if the backend is unavailable.
4. In Dev Room > Today, verify raw sessions, bot/automation/legacy categories, non-bot and engaged browser counts, linked verified registrations and first matches. There is no backfill of historical attribution.

## Definitions and limitations
- Session: existing 30-minute idle window, with browser IDs deduplicated per report. Raw sessions include crawlers. Old sessions remain legacy/unclassified.
- Known bot: server request User-Agent matches known crawlers; suspected automation: webdriver/headless/automation indicators. Non-bot browsers are either unconfirmed or engaged. A trusted client input is an engagement signal, not proof of a human. Actual players are verified registrations with stored completed match results.
- Acquisition: first source per session, inferred from sanitized UTM source, external referrer host, or valid player referral presence (never its token). Direct-or-unknown includes referrers withheld by apps/browser policies. Medium/campaign are optional sanitized tags. Session source groups can overlap across multiple visits by a browser.
- Conversion: distinct browser IDs attributed to verified registrations divided by distinct non-bot browser IDs from the selected visit cohort. First eligible visit in the seven days before auth signup receives credit, when the same opted-in browser reaches account claim. No historical account backfill; cross-device verification or blocked analytics may be unattributed. First match is derived from recorded solo/online reward data.
- Privacy: no raw IP, User-Agent, full referrer URL, arbitrary URL params, email, credential, referral token, or fingerprint is persisted in analytics tables. Optional first-party random browser IDs and sanitized campaign/domain fields only; private account linkage is used for aggregated funnels and not exposed by public read APIs. Opt-out and GPC/DNT stop future tracking and linking, not retrospective deletion. Existing infrastructure logs are separate.
- Production host only (playsuits.app), excludes playtest URLs and hidden tabs. Updates never block gameplay or account setup.

## Marketing link examples
https://playsuits.app/?utm_source=reddit&utm_medium=social&utm_campaign=playtest
https://playsuits.app/?utm_source=instagram&utm_medium=social&utm_campaign=playtest
https://playsuits.app/?utm_source=discord&utm_medium=community&utm_campaign=playtest

Use concise, non-personal tags. Do not put personal names, email addresses, or account IDs in tags.
