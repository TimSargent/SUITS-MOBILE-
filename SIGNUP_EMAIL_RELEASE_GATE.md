# SUITS Milestone 1: account email reliability release gate

This gate applies only to account signup, verification, sign-in and password recovery. It does not modify the tutorial, player communication, saved progression, or collector entitlements.

## Automated coverage
- Signup and resend use the existing canonical SUITS redirect, without bypassing email confirmation.
- Verification and recovery waiting screens restore the email and resend cooldown within the requesting tab; only email address, flow, timestamps and request-acceptance state are stored there, never a password, OTP or callback token.
- Retry-After responses and uncertain network failures do not automatically send another email.
- Recovery resends use the recovery endpoint, not signup. Expired links route to corrective action.
- A transient failure accepting a callback can be retried in memory after sensitive URL fragments are removed. A consumed recovery code is not re-submitted after a password-update failure.
- Real registration and profile establishment are separate from all browser fixtures.

## Production configuration (verify in Supabase Dashboard)
- Keep email confirmation enabled. Check the site URL and exact permitted redirect (https://playsuits.app/accounts-v070.html). Do not broaden redirect allowlists unnecessarily.
- Confirm a configured transactional SMTP provider with a verified sending domain. Supabase's built-in SMTP is not intended for public-user delivery. Set authentication email limits within provider capacity; do not disable rate limiting.
- Confirm SPF and DKIM pass and DMARC is aligned. Disable email link rewriting/tracking that can damage one-time links. If changing templates, provide the existing confirmation/recovery link plus an optional code supported by the corresponding Auth flow; verify both before replacing production templates.
- Provider acceptance and inbox arrival are separate; use delivery/bounce events and an actual controlled mailbox. Do not log addresses, passwords, tokens, or link contents into analytics.

Official references:
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/testing-auth-flows
- https://supabase.com/docs/guides/auth/auth-email-templates
- https://supabase.com/docs/guides/deployment/going-into-prod

## Controlled live acceptance
Use addresses controlled by the SUITS team. Do not send test messages to other players or create a callsign merely for testing, since collector serials are permanent.
1. Verify one recovery message against an existing approved test mailbox without changing its password.
2. Verify new signup and resend delivery to designated Gmail, Outlook, iCloud and Apple relay test addresses; record acceptance/arrival, not codes or links.
3. Verify latest link, expired link, alternate browser and optional code path (only if the installed template includes a code).
4. On an expressly approved final test account, complete callsign, verify cloud profile and six starter series / 78 individual identifiers, sign out and restore on another device. Never delete or recycle allocated collector serials.
5. Check the recovery link on an approved disposable test account and actually update that account's password, then sign in with the new password. Do not reset a real player's password for a test.

Do not mark provider delivery or this live acceptance gate passed solely because the simulated regression suite passes.

## 2026-12-23 live smoke test
One expressly approved recovery request through the production v1.2.18 form resulted in a SUITS-branded email arriving in the designated Gmail inbox (not spam). No link was opened, password changed, or new account created. Gmail's Authentication-Results reported SPF, DKIM and DMARC all passing on that message. This confirms recovery email delivery and sender authentication for that specific mailbox and message, not the new-user confirmation flow, other providers, or the complete SMTP dashboard configuration.
