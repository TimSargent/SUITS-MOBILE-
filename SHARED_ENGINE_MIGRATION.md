# Shared engine migration

The canonical browser rules entry point is `suits-core.mjs`. Career, Competitive and Academy use its underlying engine. The online client uses its card metadata. `pvp-core-adapter-v1115.mjs` is a staged transport layer that calls the same rules implementation; it is **not** used by the deployed Supabase function yet.

Do not replace the legacy server engine blindly. Integrate the adapter behind an explicit new-match protocol negotiation, keeping existing matches on the legacy state machine. Bundle canonical sources into the edge deployment (no separately maintained rules fork), ensure the new action names and private view are supported by both clients, validate database faction constraints and ranked eligibility, and run two-client tests with clocks, reconnects, CAS races and private-hand isolation before enabling. Roll back by disabling new-match negotiation; do not reinterpret saved states.

Tests: `node --test suits-core.test.mjs pvp-core-adapter-v1115.test.mjs`.
