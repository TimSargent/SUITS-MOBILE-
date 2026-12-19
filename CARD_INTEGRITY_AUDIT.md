# SUITS serialized-card integrity audit

## Threat model and definition
A duplicate is two purported physical collectibles with the same permanent faction + edition + serial + card position. Different serials with identical art/rank, ordinary unnumbered gameplay cards, saved deck references, foil cosmetics, and historical match snapshots are not duplicates.

The existing database constraints and player write restrictions remain in place. A duplicate mint is rejected before it can become inventory. The server reconciles the affected deck's expected inventory, registered card IDs, and issuance provenance, and writes a searchable `SUITS_CARD_INTEGRITY_AUDIT` PostgreSQL log incident. The log survives transaction rollback; a transactional audit-table write in the same rejected transaction would not. Identity edits are also blocked. Audit entries are incidents, not proof of cheating.

Existing trading transfers update the owner on the same row, and foil/art metadata updates preserve the actual owner. This migration separates metadata updates from true minting to avoid false duplicate alarms.

## Operator review
- Search Supabase PostgreSQL logs for `SUITS_CARD_INTEGRITY_AUDIT`.
- Use the service-role-only RPC `public.suits_card_integrity_audit()` for a full read-only audit, or provide faction, edition, serial to scope an audit. The output is a JSON reconciliation with `ok`, counts, and issues.
- The migration runs one baseline reconciliation. It never auto-deletes, auto-bans, or confiscates cards.
- Configure a production log alert or external durable log drain to notify operators and retain failed-write incidents beyond the platform log retention window. This migration does not configure that infrastructure.
- A blocked duplicate attempt may have a clean reconciliation: the attempted duplicate never entered inventory. Review the reason, identity, actor (when available), and logs before drawing conclusions.

## Verification / deployment
Run `supabase/tests/card_integrity_audit.sql` only against an isolated, fully migrated database with psql ON_ERROR_STOP. The test rolls back its fixtures and checks exact duplicate rejection, immutable identity, legitimate distinct serials, cosmetic updates, owner preservation, repeated issuance history, and RPC access control. Review the two expected incident logs separately; SQL tests cannot prove external logging retention. Also exercise concurrent minting in two independent sessions and rerun the Trading Table integration suite before deploying.

This guard covers card-table minting and identity changes, including the existing deck issuance path. It is not a complete fraud detector for every conceivable game-client or future pack-payment exploit; future mint/purchase paths must use server-authorized, idempotent transactions. Privileged database administrators can still bypass database controls.
