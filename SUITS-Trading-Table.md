# Trading Table — v1.1.76 (beta)
## Navigation
Trading Table is a standalone main-menu entry, separate from player profile, Collection and Deck Builder. The online lobby also links directly to a commander's trade form.
- Direct Trades: propose an exchange of one owned physical collectible for one specific card owned by another verified commander.
- Gifting: offer one card without requesting a card in return.
- My Offers: incoming and outgoing pending offers. A receiver may accept/decline; a sender may cancel.
- Trade History: paginated immutable offer outcomes available to both participants.
- Marketplace: visible as a future feature; no currency, listings or purchases are enabled. Tim explicitly chose to launch direct exchanges and gifting first, design currency later.

## Safeguards
Offer lifetime: 7 days. One outgoing offer per card, up to 20 open offers and 50 creations/day per commander. Confirm the exact card IDs before sending or accepting. Only an accepted offer transfers anything; no currency or real money. Card metadata, serial, original owner and lifetime history are not reissued. A completed transfer records card-level provenance and atomically updates current ownership; conflicting offers become unavailable. An explicitly equipped traded-away ID becomes a base slot, and already-started match snapshots remain unchanged. Current collector inventory is the source of truth; the old print registry remains the issuance record. Authenticated verified players may see the collector-facing card inventory of a selected unblocked commander; legacy details are available to the current owner and both participants of an active offer. Private account data and offer lists are not public. No mass gifting or multi-card bundles in this first release.

## Future
Marketplace requires a secure server-owned separate wallet, pricing, grants/earn rules, and transaction ledger. No conversion, purchase or payout rate is established. Card-bound CP abilities remain deferred.
