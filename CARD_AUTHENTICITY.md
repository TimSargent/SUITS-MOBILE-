# Private SUITS issuer fingerprint

Every serialized collectible minted in the same SUITS database carries the **same SUITS-only issuer fingerprint**, generated once by the database. This is not its public collector serial and is never included in the card artwork, card JSON, saved decks, match snapshots or trading responses.

A shared mark alone is not proof of authenticity; it could be copied. The private issuer signs each card's permanent identity with HMAC-SHA-256 using a separate, database-generated 256-bit signing key. Each proof is bound to the common issuer mark and that particular card ID. The key, raw fingerprint and proof live only in the restricted private database tables. A transfer or foil update never generates a new fingerprint or proof.

## Operator access

- The service-role-only RPC `suits_card_authenticity_status(p_card_id)` returns only the card ID and a status: authentic, missing_seal, invalid_seal, or not_found.
- The existing `suits_card_integrity_audit()` now checks authenticity together with serialized identity, inventory and provenance. Invalid/missing marks are logged when transfer is attempted, and the transfer rolls back. Normal players cannot call either audit RPC or access either private table. The raw secrets are not exposed to the service role.
- For cards created before this migration, registry-consistent cards with one recorded issuance receive the same mark with source `legacy_backfill`; others remain unsealed for investigation. This reconciles legacy records, not a cryptographic guarantee about past events.
- Never copy the signing key to a client, repository, log, chat or external analytics provider. Protect database backups and restrict database-owner access. This implementation is a single-issuer key; plan a versioned rotation/migration before changing or retiring it. Do not regenerate the live fingerprint on deploy or key rotation.
- A database-owner compromise or an authorized-but-fraudulent mint path is outside what a cryptographic stamp alone can prevent. Keep payment authorization, server-authorized minting, uniqueness and idempotency defenses.

## Verification

Requires PostgreSQL pgcrypto in the Supabase extensions schema; migration fails explicitly if missing or installed elsewhere. Run both `supabase/tests/card_integrity_audit.sql` and `supabase/tests/card_authenticity.sql` in an isolated, fully migrated PostgreSQL database, and check expected PostgreSQL incident logs separately. The second test checks the common issuer, identity-bound HMAC, private permissions, status-only RPC, legitimate metadata and ownership updates, tampered/missing seals, and transfer rejection (when a test account exists). No live deployment or external alert routing is included.
