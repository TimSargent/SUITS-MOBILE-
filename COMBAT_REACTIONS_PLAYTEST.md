# Ghost and Reverse — isolated solo playtest

Equip Ghost (2 CP) and/or Reverse (4 CP) on a custom loadout in My Decks.
Save CP at Command. During combat, Boomerang or Systems Sabotage removing one of
your deployed cards opens a reaction choice if an equipped ability is affordable.
Passing or timing out spends nothing. Ordinary cleanup, voluntary sacrifices,
hand removal, exchanges, and Shield Breaker's post-score exile do not trigger.
Only one reaction can be chosen per removal; Reverse cannot recursively trigger
another reaction. Existing preparation purchases are independent.

- Ghost: +2 score in this engagement and the next two, nonstacking.
- Reverse: choose an enemy deployment to reduce by the removed card's effective
  deployed value (discard at zero, no replacement), or deal half that value
  rounded up to enemy HP at engagement resolution, bypassing combat shields.
  Card-independent score bonuses are not included. Once per engagement.
- AI can use eligible reactions and may reserve CP when facing equipped removal.
- No starting HP, CP income, artwork, ownership, or other mode changes.
- Solo only: PvP/ Tables are intentionally not enabled or deployed. A future
  multiplayer protocol and server deployment must handle reaction clocks,
  targeting and snapshots; the saved loadout projects ordinary abilities for existing servers and retains the ordered solo-only abilities in a separate validated field. No multiplayer rule deployment is required.

Testing: run `node --test combat-reactions-v1202.test.mjs` and the full regression
command in the workflow. The browser test uses the actual page and engine with
offline fixtures (no live account access). At mobile widths, it exercises costs,
card choice/confirmation, Ghost, and passing.

For live-play balance, track KO, HP decision, draw, average ending engagement,
CP held at combat start, reactions offered/accepted, and damage by Reverse target.
Initial target is majority knockout finishes, without changing 15 starting HP.
