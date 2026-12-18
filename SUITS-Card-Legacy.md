# SUITS Card Legacy — v1.1.74

**Rarity is issued. Legacy is earned.** Card identity is faction, edition, serial, and card position (Ace = 01). E.g. AFTON-01-00002-02. Neither a player UUID nor a screen name is part of a lifetime statistic's key.

## Lifetime record
- A completed match contributes at most one ledger record per card, mode, match and engagement. Match totals count distinct matches. Earlier client observations remain separate; known deployments deduplicate by mode, match and round.
- Warfare and Tables read server-owned settled match state; Career, Competitive and Practice read client-reported saved receipts and account round logs. These categories are always labeled distinctly and do not grant gameplay bonuses.
- Round finisher: last identifiable own deployment still present in a won engagement. Duel wins compare scores (respecting Warp World). Tables require a positive outgoing attack margin. A final blow additionally requires actual lethal damage (duel match winner, Tables sole damaging attacker).
- Combo completion: last eligible deployment with a recorded straight/signature combo. Comeback round: winning engagement when the card's side had 1–3 HP immediately before combat (inferred from resolved life and damage).
- Combat contribution is the printed base value of an unambiguously surviving deployment, not its temporary buffed value.
- Signature ability is the most-used directly evidenced card-specific ability in the selected record category; ties are alphabetical. Infiltration, tagged universal cards (Zombify/Illegal Upgrade), Mutation/Overclock, Symbiosis, Undying Roots and Advanced Recon are attributed where the source identifies a card. Persistent upgrades are counted at most once per match. No generic ability purchase grants every card automatic credit.
- Ambiguous transferred/swapped cards and unsupported effects are not guessed. Deck issuance predates credited matches. Tournament records remain untracked until an official tournament result source exists.

## Persistence and security
- The private ledger has a card-ID/engagement primary key and no client write grant. Ownership provenance is append-only at the current deck entitlement level. Current owner checks guard the read RPC; former-owner card records survive an ownership change.
- Live match settlement triggers are non-blocking on collector errors (database warning). No match engine, combat values, ownership serials, or foil entitlements change.
- Card trading is not yet enabled. Future individual trading must add card-level ownership entitlements and snapshot ownership at match start; it must not rewrite card IDs or these lifetime records.
