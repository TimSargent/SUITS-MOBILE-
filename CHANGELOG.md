# SUITS changelog

Player-facing release notes. Historical entries are reconstructed from commit descriptions; they do not certify deployment.

Detailed technical history: [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md).

## v1.2.48 — Trading Table & Card Exchange Polish (2027-01-01)

- Trading Table now centers direct trades, gifting, and incoming offers, with trade history available on demand.
- Choose cards visually from collections across all six collectible factions. Filter by faction, finish, card name or serial, and inspect larger original-format cards and their available legacy details.
- Review exact serialized cards before sending or accepting an offer. Compact offer lists, expandable history and a card acquisition screen make trading and gifting easier to follow.
- Existing transfer rules, ownership, foil finishes, card formatting and all combat mechanics are unchanged. Marketplace purchases remain unavailable.

## v1.2.47 — Simplified Play & Multiplayer Navigation (2027-01-01)

- Play now features Career Mode and Multiplayer, with Daily Challenge underneath. Custom AI match settings and Training Academy remain accessible from Career.
- Multiplayer separates private 1v1 friend invitations, ranked 1v1 matchmaking and Tables for 2–5 players. Ranked matchmaking suggests an available opponent by skill rating; they still accept the challenge.
- Updated lobby and match-result layouts, including narrower phone readability and consistent tablet and desktop presentation. Combat rules, progression, card ownership and faction abilities are unchanged.

## v1.2.45 — Development update (2026-12-31)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.2.44 — Deck & CP Ability Management Polish (2026-12-31)

- Custom and starter decks are separated. Inspect, edit and equip decks with clear actions, while cards and CP abilities have dedicated tabs.
- Ability descriptions, locked abilities, card edition selection, and faction unlock requirements appear only when relevant. Arsenal highlights XP and the next available unlock.
- Battle preparation shows applicable mode restrictions; original card artwork, serials, foil finishes, formatting, ownership, progression and combat rules are preserved.

## v1.2.43 — Collection & Card Inspection Polish (2026-12-31)

- Owned and Catalog tabs separate individual collectibles from 59 public card designs. Faction selection stays visible; additional filters are available on demand.
- Larger card previews, swipe and arrow navigation, and expandable card legacy, identity, provenance and history simplify Collection and My Decks.
- Original card artwork, serials, foil finishes, formatting, ownership and gameplay remain unchanged.

## v1.2.42 — Battle Preparation Polish (2026-12-30)

- Career prioritizes the equipped deck and Start Match; advanced opponent, difficulty and health options and faction briefings remain available. Competitive keeps opponent and difficulty controls visible.
- Warfare focuses on players, challenges and eligible decks; Tables prioritizes seats and readiness with optional hosting and management controls. Training puts guided practice before the field manual.
- Original battle rules, faction eligibility, card artwork, print formatting and progression remain unchanged.

## v1.2.41 — Audience & Acquisition Analytics (2026-12-30)

- Dev Room now reports new and returning browsers, acquisition sources, approximate geography where available, and estimated traffic classification.
- New same-browser conversion funnel separates linked registrations, verification and completed matches from overall account totals; Day 1, 7 and 30 retention tracks completed-match cohorts.
- Optional first-party analytics respects opt-out and browser privacy signals; no raw IP addresses are stored by the new analytics system. Existing card formatting, gameplay and progression remain unchanged.

## v1.2.40 — Card Print Compatibility (2026-12-30)

- Warfare now has separate visual regression checks for Standard and Large card print across all six available collectible factions on compact phones. Switching back to Standard must restore the original card formatting exactly.
- Card artwork, original formatting, approved 175% Large print, gameplay rules and collection data remain unchanged.

## v1.2.39 — Combat Clarity & Accessibility (2026-12-30)

- Engagement results now open the debrief automatically after the Resolve animation; return to the battlefield or tap the score bar to review results again. Redundant Resolve labels, controls and expired ability notices are removed.
- Gameplay settings now offer optional 175% large print for card ranks and suit symbols, with a live artwork preview and a saved device preference. Standard collectible formatting remains the default.
- Career, Competitive, Warfare, Training and Tables retain their existing scoring, card ownership, faction effects and timers. Tables debriefs follow the server countdown.

## v1.2.38 — Welcome to SUITS (2026-12-29)

- A new visitor welcome page introduces SUITS with large overlapping cards and a rotating showcase of all eight factions, featuring original card designs and faction colors.
- Create an account or sign in from clear entry points. Returning players with an active session skip the welcome page; email verification and recovery retain their existing flows.
- The welcome page adapts to phone, tablet and desktop and supports pause, manual faction selection and reduced motion. Gameplay, card ownership and progression are unchanged.

## v1.2.37 — Command Points Clarity (2026-12-29)

- Command Points explanations are consistent across the Rules, Training Academy, onboarding and Tables, including the normal 5 CP award and when equipped abilities take effect.
- The guided basic drill explains standard CP income after the lesson; Tables correctly describes Crystalline's universal abilities. The onboarding and compact training layouts remain readable.
- Combat rules, CP costs, difficulty, progression and collectible card statistics are unchanged.

## v1.2.36 — Card Legacy Identity (2026-12-28)

- Card Legacy records exact serialized cards across every collectible faction in Career, Competitive, custom HP practice, Warfare and Tables. Repeated Alien Collective units and growing Crystalline cards retain their individual identities.
- Card exchanges, resurrection and trading preserve the original collectible history. Duplicate records are prevented and uncertain historical deployments are not invented.
- Combat rules, scoring, difficulty and card serial numbers are unchanged.

## v1.2.34 — Combat Clarity (2026-12-27)

- Tap a faction name to inspect its passive bonus before making a tactical decision. Revealed qualifying cards are highlighted as faction score is earned.
- Round results show authoritative score breakdowns and damage in Career, Competitive, Warfare, training and Tables. Unrevealed multiplayer information stays hidden.
- Faction information, bonus activity and round results use the same smooth two-pulse, faction-colored reveal. Combat rules, difficulty, CP prices and turn timers are unchanged.

## v1.2.32 — Round Announcement Clarity (2026-12-25)

- Round titles and CP ability announcements no longer overlap. The round title appears first, followed by queued ability feedback.
- Existing round timing, combat responsiveness, STRATOS difficulty, CP unlocks and gameplay rules are unchanged.

## v1.2.31 — Veteran Rebalance (2026-12-25)

- Veteran STRATOS occasionally chooses a slightly weaker legal card in Career, Competitive and practice, without changing the deal or combat rules.
- CP purchases, intelligent reactions and XP-matched ability access are unchanged. Recruit, OP and higher Collective threat tiers keep their existing behavior.
- Competitive multiplayer rules, CP prices, XP rewards and card ownership are unchanged.

## v1.2.30 — A Fair Fight (2026-12-25)

- Recruit is the default for new Career, Competitive and practice setups. The Alien Collective starts at Scout. You can still choose tougher difficulty settings.
- STRATOS matches enemy faction ability thresholds to your active faction XP and universal ability thresholds to your account XP at the start of every AI match.
- Recruit sometimes chooses a weaker legal deployment, misses a CP opportunity or passes up an offensive straight. Card deals, combat rules, CP prices and multiplayer balance are unchanged.

## v1.2.29 — Every Move Matters (2026-12-24)

- Ordinary card deployments are final in Career, Competitive, Warfare and Tables. The free Recall Card action has been removed.
- Combat retains its normal response speed and turn timers. All existing CP abilities, including Veteran Recall, Tactical Retreat and Boomerang, remain available.
- Older multiplayer clients cannot undo a committed card; card ownership, XP, CP prices and combat balance are unchanged.

## v1.2.28 — Faster, Passive Card Recall (2026-12-24)

- Card Recall no longer adds an artificial delay to STRATOS. Solo opponents respond at their normal speed.
- Recall fades into the vacated hand slot without blocking combat and disengages when the relevant opponent commits their next card.
- Career, Competitive, ranked and social Warfare, and Tables use the same passive recall behavior. Existing CP, XP, combat deadlines, and card ownership are unchanged.

## v1.2.27 — Card Recall and Responsive Battlefield (2026-12-24)

- Recall a deployed card to its original hand slot before the relevant opponent commits the next card. Recall costs no CP and does not reset the combat timer.
- Recall works in Career, Competitive, Warfare and Tables; irreversible deployments remain locked.
- Refined tablet layouts and scroll behavior across combat, collection, Arsenal, results and training.
- Improved new-player introduction presentation and device-aware layouts.

## v1.2.26 — Responsive Player Profile (2026-12-24)

- A compact commander card shows rank, level, XP and progress to the next level.
- The profile uses a two-column dashboard on tablets, with career and ranked statistics beside match history and cloud tools. On phones, details remain scrollable.
- Combat medals and account details stay accessible. No progression, account or gameplay rules changed.

## v1.2.25 — Unified Player Profile (2026-12-24)

- Player Profile combines rank, XP, faction mastery, career and ranked records, combat medals and multiplayer history.
- Cloud status, manual sync and backup are in Player Profile. Removed the separate Service record, Cloud progression and unfinished Customization entries.
- Existing player data, match rules, card ownership and XP requirements are unchanged.

## v1.2.24 — iPad layout and first-login welcome (2026-12-24)

- New players automatically see the six-slide SUITS introduction on their first completed account setup. Skip or finish is remembered separately for each verified account.
- The main menu, guided basic training, Academy and introduction now adapt to tablet portrait and landscape viewports, with larger cards and readable controls.
- No changes to match rules, CP costs, XP requirements or card ownership.

## v1.2.23 — Flexible battlefields and smoother mobile navigation (2026-12-24)

- Career, Warfare and two-player Tables adapt to phone, tablet and wide-screen layouts. Handheld controller navigation supports selecting, deploying and inspecting cards.
- Match results scroll with Main Menu and Next Opponent controls kept accessible. Arsenal keeps Close visible and clarifies faction and account XP milestones.
- Multiple-opponent Tables retain their specialized targeting layout. Game rules, CP costs, XP requirements and card ownership are unchanged.

## v1.2.21 — Earn Your Arsenal (2026-12-23)

- Faction CP abilities unlock automatically from lifetime XP earned with their faction; universal abilities use total account XP. XP is never spent.
- Crystalline becomes playable after 10,000 XP or 35 qualifying victories, plus four play sessions with at least three completed matches each.
- Existing earned unlocks and founder ability access are preserved. Decks show locked milestones without modifying their saved card selections.

## v1.2.19 — Reliable account email recovery (2026-12-23)

- Verification and recovery waiting screens resume after a refresh. They offer a clear resend action and respect server retry limits without automatically sending duplicate emails.
- Expired links and interrupted email callbacks can be retried safely. A recovery session can finish setting a new password without repeating a consumed email code.
- All verified players now receive their matching serialized Verd starter deck; Josh’s existing Joshua Relic deck and foils are preserved. Tutorial and gameplay rules are unchanged.

## v1.2.18 — Simpler SUITS accounts (2026-12-23)

- Email sign-in is the default, with separate create-account, verification, callsign and recovery screens. Existing callsign logins and original playtest profile recovery remain available.
- A new verified account confirms its cloud profile before entering the main menu. Interrupted setup can be resumed without replacing an existing profile.
- Verification resend countdown, clearer recovery instructions and account-request timeout handling reduce confusing signup failures. No changes to tutorials, combat, player communication or card ownership.

## v1.2.17 — Fresh random Career opponents (2026-12-23)

- Career’s Random opponent selection now draws a different eligible faction after every match when you choose Next opponent, whether you won, lost or drew.
- Choosing a specific opposing faction still lets you rematch that faction. Your deck, difficulty, HP settings and match rewards are unchanged.

## v1.2.16 — Warfare and Career presentation parity (2026-12-23)

- Social and Ranked Warfare use the Career-style battlefield, damage animation and engagement debrief with live authoritative timers and readiness.
- Advanced Recon uses the actual card artwork, with separate Recon and Systems Sabotage confirmation. Command confirmation stays visible while scrolling abilities; full-size cards stay reachable on short screens.
- Moved the redundant Command Center shortcut from Play to Profile. All existing tools and in-match abilities remain available.
- Player chat is temporarily disabled in Warfare and Tables while additional safety and moderation protections are developed. Gameplay, scoring and progression are unchanged.
- Patch Notes now highlights the latest update and offers a searchable, expandable release history in Profile.

## v1.2.15 — Boomerang balance adjustment (2026-12-23)

- Boomerang now costs 6 CP instead of 3 CP across every supported faction and game mode.
- Boomerang's targeting, replacement restrictions and reaction interactions are unchanged.

## v1.2.14 — Battlefield presentation polish (2026-12-23)

- Replacement instructions appear in the action area instead of consuming a duplicate battlefield banner.
- Reaction controls and the combat header remain separate from scrolling card rows; card sizing is unchanged.
- Medal announcements sit with the engagement score rather than over the CP status.
- Completed CP effects move into an expandable final-engagement recap on results screens. Training lesson content no longer sits behind sticky cards.

## v1.2.13 — Battlefield fit and tactical clarity (2026-12-23)

- Compact mobile combat chrome and keep card dimensions unchanged; hand and action controls stay in reach.
- Concise, transparent action feedback and more readable altered combat values.
- Conceal enemy command CP spend until public activation; distinguish a double knockout from a round-limit draw.
- STRATOS evaluates faction scoring and legal card sequences in Warp World. No changes to CP prices or combat rules.

## v1.2.12 — Battlefield-first CP feedback (2026-12-23)

- Shared transparent, click-through action feedback across Career, Warfare and Tables; solo animations no longer pause legal actions or the combat clock.
- Boomerang updates the battlefield before its announcement and animates the returning card. Reverse and Ghost prompts pulse in the faction color; the CP balance reflects the live game state.
- Advanced Recon highlights the chosen card, even among identical ranks. Intelligence remains visible in the compact rail instead of a battlefield-covering popup.
- CP costs, scoring, ownership and opponent ability secrecy remain unchanged.

## v1.2.11 — Combat HUD and action notifications (2026-12-23)

- Smaller, transparent combat action strips fade in and out without obscuring the battlefield or requiring a Continue tap.
- The player CP balance is larger and faction-colored. Ghost and Reverse prompts ease into the faction color and pulse; the CP counter updates immediately upon activation, before the animation completes.
- Battlefield dimensions, hidden opponent selections, combat rules, CP costs and card ownership are unchanged.

## v1.2.10 — Translucent combat action notifications (2026-12-23)

- CP action announcements no longer dim the whole battlefield. Translucent panels keep the deployed cards visible behind the notification.
- Every solo ability and reaction scene gently fades in and out; ordinary announcements are shorter and dismiss automatically or with Continue. Reduced-motion settings are respected.
- Public ability status banners, hidden enemy selections, combat timing rules, CP costs and card ownership are unchanged.

## v1.2.9 — Battlefield-first combat (2026-12-22)

- Keep both battlefield rows visible during solo combat reactions. Select ability targets directly on deployed cards; cards remain fixed size.
- Public CP status banners show a fully readable current effect; tap to see additional effects. Open STRATOS advice without compressing the HUD.
- Replacement instructions clear when no longer needed. Combat mechanics, CP costs, card artwork, and ownership are unchanged.

## v1.2.8 — Stable battlefield and clearer reactions (2026-12-22)

- Ability scenes no longer replay previous-engagement events when the next Command phase begins. New activations still announce in sequence.
- Public statuses use one swipeable strip with active abilities first and completed effects grouped. Battlefield card dimensions no longer depend on the height remaining after ability notices; short screens scroll the arena instead of shrinking cards.
- Reverse distinguishes potential HP damage from the actual HP lost, including no additional damage if regular combat already defeated the target. Combat rules and CP costs are unchanged.

## v1.2.7 — Uniform CP ability status (2026-12-22)

- All 40 equipped CP ability IDs across the six factions share the same activation and status presentation. Opponent command choices stay sealed until their effects become public.
- Resolved effects report actual outcomes; active effects show their current status, including Warp World and Ghost. Private refunds and unrevealed targets are not broadcast.
- Career, Competitive, Warfare and Tables use one banner style; network play uses non-blocking activation highlights. Combat costs, rules, artwork, ownership and balance season are unchanged.

## v1.2.6 — Tactical secrecy and public ability status (2026-12-22)

- Enemy CP choices and private preparation remain hidden until a public effect occurs; Warp World still announces before combat. Resolved action scenes show what actually happened.
- A compact status rail shows public ongoing abilities and remaining Ghost engagements; the Warp World warning stays visible through resolution.
- Warp World rewards, combat medals, and engagement-based daily objectives use reversed scoring. Existing match records and card ownership are unchanged. Solo combat presentation only; multiplayer game rules are unchanged.

## v1.2.5 — Clearer combat action announcements (2026-12-22)

- Short, sequential announcements explain which player selected or activated an ability, its actual visible effect, and recorded CP cost when applicable. Scenes auto-advance or can be dismissed with Continue.
- Warp World is announced before combat with a prominent persistent lowest-score-wins warning. Reactions and ability outcomes appear before damage and the debrief.
- Solo Career and Competitive playtest only. Combat rules, STRATOS decision policy, card artwork, ownership, and current balance season remain unchanged.

## v1.2.4 — Smarter STRATOS and current balance season (2026-12-22)

- STRATOS weighs Warp World and Boomerang against expected combat scores, faction composition and replacement value. It preserves CP for Ghost or Reverse after observing battlefield removal.
- The Dev Room separates the new rules and AI cohort from historical results, with faction matchups, mode, difficulty, wins, losses, draws, knockout rate, average rounds and recorded ability usage.
- Solo Career and Competitive only; multiplayer rules, existing matches, progression and card ownership are unchanged.

## v1.2.3 — Combat action animations (2026-12-22)

- See Ghost and Reverse activate in short combat scenes showing the CP spent, removed card value and actual effect on the target.
- Reverse shows deployment reduction or direct HP damage. Ghost shows the +2 score bonus for up to three engagements. The combat clock pauses for the scene; reduced motion is supported.
- Career and solo Competitive playtest only. Existing combat rules, CP prices, card formatting, foil finishes and ownership are unchanged.

## v1.2.2 — Combat reactions playtest (2026-12-22)

- Equip Ghost (2 CP) or Reverse (4 CP) in a custom loadout for Career or solo Competitive. Save CP during Command to react when Boomerang or Systems Sabotage removes your deployed card.
- Ghost grants +2 score for the current engagement and up to two more. Reverse reduces an enemy deployment by the lost attack, or directs half (rounded up) to enemy HP at resolution. Passing costs nothing.
- Solo playtest only: Warfare and Tables retain their existing rules. Starting HP, CP income, collectible card ownership and artwork are unchanged.

## v1.2.1 — Universal card print standard (2026-12-21)

- All six active factions use the same card-relative corner numeral size, mirrored suit-symbol layout, and verified collector serial placement.
- The common card frame is used throughout Career, Competitive, Warfare, Tables, Training Academy, Collection, deck inspection and the Trading Table.
- Approved artwork, foil finishes, special Verd relic art, card identifiers, ownership and gameplay values are preserved.

## v1.2.0 — Collective First Edition (2026-12-21)

- The Drone, Demon and Queen retain their original artwork with mirrored corner values and suit symbols, a borderless card face, and official SUITS typography.
- Collective cards in player collections and deck inspection display their permanent First Edition identifiers. Existing card ownership, trades and serials remain unchanged.
- Awarded Collective foils use angle-dependent iridescent reflections on armor and artwork, with a stronger red shimmer on the Demon. Standard cards remain standard.

## v1.1.98 — Animated foil session showcase (2026-12-20)

- The redesigned session restoration screen features the SUITS wordmark, a morphing suit-symbol loader, and the prompt “Pulled a foil yet? Keep going!”
- Each restoration selects a random foil design from Diamonds, Verd, Boffin, or Crystalline, using the approved foil artwork and a gentle perspective tilt.
- The optional art never blocks session restoration; reduced-motion and unavailable-image fallbacks remain supported.

## v1.1.97 — Boffin Systems Sabotage confirmation fix (2026-12-20)

- Advanced Recon's normal confirmation and optional Systems Sabotage activation now appear together in a non-scrolling action area when eligible.
- The 2 sacrifice, 2 additional CP cost and pre-score enemy battlefield discard are unchanged.

## v1.1.96 — Tables concurrent engagements and refined battlefield (2026-12-20)

- Both sides of a locked matchup use the normal PvP battlefield with larger, proportional cards. Other commanders remain visible in a compact live scoreboard.
- Independent target groups alternate deployments concurrently with separate 15-second turn clocks. Players targeting a shared defender or linked opponents take coordinated turns.
- Target selections stay private and damage still resolves together at the end of each round. Concurrent actions rebase safely only while their original deployment turn is valid.
- Existing Tables matches preserve their original turn scheduling; new matches started from the updated client use concurrent engagements.

## v1.1.95 — Tables target lock and focused combat (2026-12-20)

- Opponent seats show each player's screen name first, with faction and rank below. Choose a target with an unmistakable reticle and a named Lock target button.
- Once the server confirms your private target, their deployment moves opposite yours while other commanders remain visible with compact HP, CP and cards.
- Damage is shown on the receiving seat with health depletion, a local impact pulse and floating HP loss; the complete damage report is expandable. Crossing attack lines are removed.
- Target privacy, turn timers, fog rules and card effects remain unchanged.

## v1.1.94 — Tables stability and Crystalline growth (2026-12-20)

- Fixed the two-player Tables battlefield render error; opening Dense Fog is now an inline notice and never blocks combat controls.
- Tables synchronizes the selected deck while unready, with improved lobby spacing and compact STRATOS status.
- Crystalline growth uses stepped crystal poses and a smoothly changing landscape across Career, Warfare and Tables, without changing card values or foil entitlement.
- Existing-email registration now provides direct paths to email sign-in, verification resend and password recovery.

## v1.1.93 — Crystalline artwork evolution (2026-12-20)

- Crystalline artwork now evolves with its visible growth value: Genesis Shard (7), Blade Entity (8–9), Warden (10–11), and Colossus (12+).
- Standard and foil inspection previews show the matching evolved form across Career, Warfare, Tables and Collection. Combat rules, base ranks and growth values are unchanged.
- When a retained Crystalline card crosses an evolution tier, its previous form briefly dissolves into crystal facets on the card before revealing the new form. Reduced-motion settings skip this effect.

## v1.1.92 — Verd First Edition (2026-12-20)

- Verd First Edition introduces the living-armored King, Queen and Jack, the Genesis Seed Ace, and official SUITS numbered Clubs cards.
- Standard Verd cards use the new graphics in Career, Warfare, Tables, Collection, loadouts and Trading; existing collector serials, ownership, history and foil entitlements are unchanged.
- Foil Ace and court cards use surface-specific reflections with animation during inspection. Joshua’s exclusive relic deck retains its original artwork and finishes.

## v1.1.91 — Crystalline First Edition (2026-12-20)

- Crystalline receives four illustrated base forms: Genesis Shard (7), Blade Entity (8), Warden (10), and Colossus (12).
- The new artwork appears in Career, Warfare, Tables, deck inspection and the collection; effective combat values and growth remain live.
- Inspect any illustrated Crystalline card to preview its animated selective holographic finish. This is an artwork preview, not issued ownership or a trading entitlement.

## v1.1.90 — Boffin First Edition (2026-12-19)

- Boffin First Edition replaces the base spade deck with the new copper, cobalt and silver artwork and official SUITS lettering for all 13 ranks.
- Verified players receive individual Boffin cards with their original signup serial. Collection, saved loadouts, card inspection, trading and history support Boffin.
- Ace, Jack, Queen and King have entitlement-controlled foil finishes, animated in card inspection. No combat or existing ownership changes.
- Restored Tables collectible outcome attribution for win, loss and draw.

## v1.1.89 — Warfare targeting and collectible inspection (2026-12-19)

- Choose Boomerang, Annex and Systems Sabotage targets directly on the highlighted battlefield cards. The ability confirmation remains visible and Inspect yields to targeting.
- Keep six-card Rapid Growth preparation hands on one row, separate preparation actions, and preserve larger battlefield cards on the final result screen.
- Unchanged cards no longer display ALTERED. Revealed opponent collectibles show their verified ID, artwork and finish; private legacy remains owner-only.

## v1.1.88 — Warfare battlefield and STRATOS corrections (2026-12-19)

- Warfare deployment rows reclaim space from nested layout padding; both card rows retain their proportions, and short screens can scroll to the complete hand and results.
- STRATOS respects server-approved legal deployments, including Boomerang replacement restrictions; Social Warfare command phases show advice for affordable equipped CP abilities.
- Ability-target timers have a readable phase label. Scoring, card ownership and combat rules are unchanged.

## v1.1.87 — Clearer account registration and verification (2026-12-19)

- Show or hide both password fields and see whether they match before registering; failed attempts preserve typed passwords while masking them again.
- Registration requires a valid email address, prevents accidental anonymous registration requests, and provides clearer verification and resend feedback with a one-minute cooldown. Email verification remains required.

## v1.1.86 — Battlefield card formatting and collectible visibility (2026-12-19)

- Older Diamonds and Verd corner ranks use the official SUITS stencil font without changing the underlying art or foil finishes. Tables deployment slots share the standard battlefield card proportions.
- Revealed collectible cards use their server-verified match identity and finish in Warfare and Tables; hidden cards and private inventory are not exposed. Ambiguous transferred cards retain a safe default face.

## v1.1.85 — Larger battlefield card showcase (2026-12-19)

- Battlefield deployments prioritize card artwork with a larger responsive card-size cap, compact combat status strips and a combined STRATOS/phase-clock row in Career and Warfare.
- The two-player Tables layout uses the same available-space card sizing. Hand actions, full card inspection, HP, CP, scoring, ability notices and collector finishes are preserved. On very short viewports the arena may still scroll.

## v1.1.84 — All-faction compact card layout (2026-12-19)

- Crystalline, Mimics, Vanguards, standard human and other text-rendered combat cards now share card-relative rank and emblem sizing. Growth captions, ability badges and alien unit overlays use compact face-relative spacing.
- Ability alerts and the battlefield use less vertical space so both deployment rows have more room. Card artwork, serials, foil and gameplay mechanics are preserved.

## v1.1.83 — Responsive battlefield card faces (2026-12-19)

- Standard human cards now scale their corner ranks, rank and suit symbols to the card itself, preventing compressed battlefield card faces from overlapping.
- The shared correction covers Career, Competitive, Warfare and Tables. Collector artwork, foil and card identifiers are preserved; game rules are unchanged.

## v1.1.82 — Live menu details and match flow polish (2026-12-18)

- The Play menu shows the live other-player count on Multiplayer and the current software version beside the SUITS logo.
- Match setup uses a compact faction briefing, while Command Phase ability cards take less vertical space. Active battle hands no longer overlay the player HP/CP panel.
- Match results prioritize the XP breakdown and move secondary controls out of the main action dock. No changes to scoring, timers, matchmaking, or account progression.

## v1.1.81 — Interface refinement and smoother loading (2026-12-18)

- Account restoration no longer exposes a default deck or stale profile. The Play screen stays compact and commander details retain a stable layout.
- Career and Competitive setup close without leaving a collapsing drawer behind. Multiplayer and Tables share the graphite and gold menu style, with clearer connection and deck-loading feedback and retries.
- Existing match rules, server APIs, XP, CP, deck ownership and combat layouts are unchanged.

## v1.1.80 — Premium SUITS main menu (2026-12-18)

- Updated the main menu with restrained graphite surfaces, champagne-gold actions, official SUITS typography and real faction card artwork.
- Play, Collection, Arsenal and Profile are now primary tabs. Tables has a one-tap entry, and My Decks, owned cards and Trading Table live in Collection. Service records, settings, update controls and patch notes remain available in Profile.
- Daily challenges are always visible; Command Center briefings, referrals and quick deploy remain available. Existing game rules, CP, XP, accounts, card ownership and saved decks are unchanged.

## v1.1.79 — Smooth deck browsing (2026-12-18)

- Deck swipes now glide gradually with bounded momentum based on release speed, instead of jumping to the first or last card. Tap-to-flip is unchanged.

## v1.1.78 — Tap to flip and fast deck browsing (2026-12-18)

- Tap either side of an inspected card to flip it. The separate Flip button is removed; card history tabs and scrolling remain available.
- Swipe gently to browse cards or flick firmly to jump to the beginning or end of a deck.

## v1.1.77 — Trading Table placement (2026-12-18)

- Trading Table now sits directly below Play Career in the Play menu, with consistent spacing and the same full-width styling as Training Academy.

## v1.1.76 — Trading Table (2026-12-18)

- Trading Table is a dedicated main-menu destination; start a direct trade from the multiplayer lobby.
- Offer a one-card exchange or gift to another commander. Transfers require explicit acceptance, can be cancelled or declined while pending, and expire after seven days.
- Exact card IDs, original artwork, foil and combat legacy transfer intact. Saved decks fall back safely; existing matches retain their equipped card IDs.
- Inspect pending offers and completed transaction history. Marketplace purchases remain disabled until the currency economy is designed.

## v1.1.75 — Individual Ownership (2026-12-17)

- Every existing serialized collectible belongs to its owner individually. Original serials, foil finishes, and history stay intact.
- Filter collection by faction, rank, edition and finish; sort by serial, rarity or issue date.
- Customize each of the 13 eligible rank slots in Deck Builder. Saved card choices are validated against ownership and frozen at match start; CP abilities remain unchanged.

## v1.1.74 — Card Legacy (2026-12-17)

- Flip an individually serialized card to view lifetime deployments, wins, losses, win rate, round finishers, final blows, special ability usage and its signature ability.
- Server-recorded Warfare and Tables results remain separate from client-recorded solo history. Ownership and achievements are keyed to permanent card IDs, never to a mutable player counter.
- Completed match history is credited when evidence is available. Tournament awards and individual card trading are not implemented yet. Combat rules, foil finishes and serials are unchanged.

## v1.1.73 — Afton Down First Edition (2026-12-17)

- All 13 Hearts cards now use approved first-edition artwork and official SUITS typography across gameplay, Collection and deck inspection.
- Verified accounts receive an Afton Down collector deck with the same permanent signup serial as their Diamond deck; individual card IDs are faction-specific.
- Afton Down cards start with standard finishes. Combat rules and existing ownership are unchanged.

## v1.1.72 — Combat and collector fixes (2026-12-17)

- Stabilized the hand on crowded combat screens; long ability messages stay readable without hiding card controls.
- Shield Breaker shows the actual reduced attack value and explains exile. Illegal Upgrade card previews retain their artwork and collector IDs.
- Verd numbered cards now use collector formatting, including the gold shofar, card number, serial and opposing corner. New verified accounts receive a permanent sequential Diamond deck serial.

## v1.1.71 — Inspect your decks (2026-12-17)

- Open Profile → My Decks, select any starter or saved loadout, and tap Inspect deck to swipe through its complete card roster.
- Inspect and flip any card to view its artwork, combat value and available collectible history. Owned foil finishes appear in the preview. Browsing never equips or changes a deck.

## v1.1.70 — Verd collector court (2026-12-17)

- Account-awarded Verd collector decks now support serialized cards, a personalized royal court and Ark of the Covenant Ace with selective foil finishes.
- Collection and the battlefield inspector support multiple owned decks and their recorded history. The standard Verd cards and existing Diamonds ownership remain unchanged.

## v1.1.69 — Selective Diamonds foil finishes (2026-12-17)

- Awarded Diamonds foil cards use animated iridescent smoke and selective metallic or ruby highlights. Printed artwork, serials and gameplay are unchanged.
- Collection and the card inspector show the card finish and foil award date for entitled cards. Standard cards retain their matte artwork.

## v1.1.68 — Smoother card inspection (2026-12-17)

- The battlefield Inspect button now fades and gently rises into view; the close-up card and dimmed background ease in and out.
- The existing card-flip animation is unchanged. Reduced-motion settings are respected.

## v1.1.67 — Battlefield card inspector (2026-12-17)

- Tap a deployed card, then Inspect to see its artwork up close. Flip to view its card details and history; match timers continue.
- Numbered Diamonds cards show the registered owner, edition, deck serial, unique ID, issue date and recent client-recorded deployments. History starts with issuance and records new deployments going forward.
- The inspector is also available in Collection. Combat actions, card ownership and progression remain unchanged.

## v1.1.66 — Diamonds serial typography (2026-12-17)

- Corrected the oversized serial-number divider and improved identifier legibility during combat. Card artwork and ownership are unchanged.

## v1.1.65 — Diamonds collectible decks (2026-12-17)

- Approved Diamonds card art for all thirteen ranks, including the ruby Ace and royal court.
- Profile → Collection shows the assigned Edition 01 serial and each unique card ID. The serial is read from account ownership in Career, Warfare and Tables.
- Combat mechanics, XP and saved deck loadouts are unchanged.

## v1.1.64 — Development update (2026-12-15)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.63 — Development update (2026-12-15)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.62 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.61 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.60 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.59 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.58 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.57 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.56 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.55 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.54 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.53 — Development update (2026-12-14)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.52 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.51 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.50 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.49 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.48 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.47 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.46 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.45 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.44 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.43 — Development update (2026-12-13)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.42 — Development update (2026-12-12)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.41 — Development update (2026-12-12)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.40 — Development update (2026-12-12)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.39 — Development update (2026-12-12)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.38 — Development update (2026-12-12)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.37 — Development update (2026-12-12)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.36 — Development update (2026-12-12)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.34 — Development update (2026-12-11)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.33 — Development update (2026-12-11)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.32 — Development update (2026-12-11)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.31 — Development update (2026-12-11)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.30 — Development update (2026-12-11)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.29 — Development update (2026-12-11)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.1.26 — Multiplayer connection recovery (2026-12-10)

- Automatic active match restoration when reopening Multiplayer Warfare. Connection status and safe resynchronization after interruptions.
- Private account-scoped Realtime wakeups with adaptive polling fallback; hidden hands stay on the authoritative endpoint.
- Interrupted actions are never blindly retried. Existing server timers and all balance rules remain unchanged.

## v1.1.25 — Shared multiplayer engine (2026-12-10)

- New public Social and Ranked matches use the same canonical gameplay engine as solo. Social supports all eight factions; Ranked remains human-only.
- Both players must refresh before starting a new match. Existing active matches retain their legacy engine.
- Server-authoritative turns, ability ownership, Fog of War, Mimic effects, timers and forfeits are preserved. No faction balance changes.

## v1.1.24 — Mimic combat clarity (2026-12-10)

- Mimic Copy and Exchange now show explicit battlefield labels, effective points and purple feedback.
- Engagement reports show the copied/exchanged values and correct per-card score breakdown.
- Presentation only: no changes to CP, faction balance, or card effects.

## v1.1.23 — Fog of War playtest (2026-12-09)

- The Vanguards and Crystalline now have Fog of War: opposing abilities normally costing 7 CP or more cost 1 extra CP.
- No surcharge for abilities costing less than 7 CP, and no passive for Mimics or Alien Collective. The Collective may still be affected by the passive, but its 4 CP Swarm ability is unchanged.
- Command Center shows Fog of War and original versus adjusted prices. Existing matches keep their original rules. All other faction mechanics, HP and CP income unchanged.

## v1.1.22 — CP economy playtest (2026-12-09)

- Rebalanced ability CP prices across all four human factions. Advanced Recon 7 CP, Systems Sabotage 2 CP, Infiltration 7 CP, Full Offensive 8 CP.
- Standard income stays at 5 CP; HP, damage, unlock prices and ability effects unchanged.
- New matches use discounted prices. Existing online matches retain the prior schedule. Updated Arsenal, command center, AI and refund paths.

## v1.1.21 — Systems Sabotage clarity (2026-12-09)

- Shared-engine Recon explains the 13 CP combined cost and why Sabotage is unavailable.
- Shows armed Sabotage during combat and the sacrificed card in the round report.
- No change to Sabotage rules: the targeted player chooses the sacrificed card.

## v1.1.20 — Shared multiplayer engine pilot (2026-12-09)

- Developer-only shared-engine playtest uses the normal online battlefield with all eight factions.
- Added private Recon, Second Chance, Sabotage, All In and Full Offensive controls and correct Mimic/Crystalline scoring displays.
- Shared-engine turn deadlines renew per deployment. Existing public multiplayer matches and matchmaking remain unchanged.

## v1.1.19 — Countermeasure clarity (2026-12-09)

- Drone and Queen cancellations now prominently identify Countermeasure as the cause in combat and engagement reports.
- Saving CP does not disable the Drone extra deployment. Countermeasure still cancels the first opposing card ability; card values and scoring are unchanged.
- Added regression coverage for the reported Drone swarm scenario in the current solo and multiplayer engines.

## v1.1.18 — Afton Down straights (2026-12-09)

- Afton Down earns +7 for three consecutive printed ranks in any order, replacing enemy rank matching. Ace is high.
- Collective Harmony adds +3 to a completed straight (10 total faction and ability bonus); cost remains 5 CP.
- Universal 2–3–4 score bonus removed from new matches. Existing online matches retain their original scoring rules.
- Mimics special opening card reduced from 12 to 11 in solo; online Mimics remains pending the shared-engine migration.

## v1.1.17 — Multiplayer playtest (2026-12-09)

- Fixed server permissions that could prevent multiplayer challenge acceptance.
- Added a developer-only STRATOS opponent using the normal multiplayer battlefield, with isolated test match data.
- Added automated production readiness checks and advanced multiplayer diagnostics.

## v1.1.16 — Earn your online arsenal (2026-12-09)

- XP purchases are restored in the Arsenal. Existing unlocks and founder playtest access are preserved.
- New online matches use account-owned abilities supported by the current server. CP prices are unchanged. Sync after buying an ability.
- The full shared-engine online migration remains staged.

## v1.1.15 — Shared rules foundation (2026-12-09)

- Career, Competitive and guided Training Academy now use the same rules entry point; multiplayer client card values use it too.
- Online server migration is staged separately; existing online matches retain their original rules.

## v1.1.14 — Patch Notes (2026-12-09)

- A permanent Patch Notes button and a refreshed What’s New briefing.
- Version history is now maintained alongside the game.

## v1.1.13 — The Vanguards (2026-12-09)

- Gladiators renamed The Vanguards. Existing progression and faction records keep their original identity.

## v1.1.12 — Alien faction emblems (2026-12-09)

- Four unique alien emblems: triangle, shield, hourglass and crystal shard. Original human suit cards remain unchanged.

## v1.1.11 — Background audio (2026-12-09)

- SUITS audio can mix with music from other apps.

## v1.1.10 — Full arsenal access (2026-12-09)

- Removed XP gates from solo abilities and passives; all existing supported abilities are available from the first match.

## v1.1.9 — Alien balance (2026-12-09)

- Strengthened Crystalline base deck and limited Mimics to one successful exchange per engagement.

## v1.1.8 — New alien factions (2026-12-09)

- Mimics and Crystalline enter solo playtesting.

## v1.1.7 — Introducing STRATOS (2026-12-09)

- Strategic AI receives its official name and SUITS stencil branding.

## v1.1.6 — Command Center (2026-12-09)

- Rotating briefings, daily challenges, quick deployment and home menu refinements.

## v1.1.5 — Adaptive Career AI (2026-12-09)

- Introduced adaptive AI arsenal access; superseded by full arsenal access in v1.1.10.

## v1.1.4 — Difficulty XP and intelligence (2026-12-09)

- Difficulty-based XP bonuses and Boffin intelligence improvements.

## v1.1.3 — Recon polish (2026-12-08)

- Refined Recon timing and Systems Sabotage.

## v1.1.2 — Systems Sabotage (2026-12-08)

- Added Boffin Systems Sabotage.

## v1.1.1 — Battlefield 2.0 polish (2026-12-08)

- Refined the new combat presentation.

## v1.1.0 — Production UX update (2026-12-08)

- Redesigned home and battle presentation after the menu and battlefield design labs.

## v1.0.95 — Small Straight (2026-12-08)

- Raised the Small Straight bonus to 18.

## v1.0.94 — Engagement debrief (2026-12-08)

- Restored point breakdown with mutual Proceed in multiplayer.

## v1.0.93 — Social Warfare (2026-12-08)

- Added supported alien factions to unranked multiplayer.

## v1.0.92 — Collective balance (2026-12-08)

- Renamed the Predator faction to Gladiators (now The Vanguards) and removed Collective reserve mechanics.

## v1.0.91 — Collective CP abilities (2026-12-08)

- Introduced Collective command abilities.

## v1.0.90 — Round pacing (2026-12-08)

- Removed the forced Resolve wait.

## v1.0.89 — Combat clock (2026-12-08)

- Shared 60-second combat timer.

## v1.0.88 — Phase timers (2026-12-08)

- Added app-wide phase timers.

## v1.0.87 — Multiplayer inactivity protection (2026-12-08)

- Introduced server-side multiplayer clocks and inactivity handling.

## v1.0.85 — Challenge alerts (2026-12-07)

- Global incoming multiplayer alerts, sound and review/decline controls.

## v1.0.84 — Alien card proportions (2026-12-07)

- Fixed stretched alien cards on the battlefield.

## v1.0.83 — Difficulty selection (2026-12-07)

- Simplified difficulties and made Veteran the default.

## v1.0.82 — Development update (2026-12-06)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.81 — Development update (2026-12-06)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.80 — Development update (2026-12-06)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.79 — Development update (2026-12-06)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.78 — Development update (2026-12-06)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.77 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.76 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.75 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.74 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.73 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.72 — Afton Down abilities (2026-12-05)

- Added Countermeasure and Assassin.

## v1.0.71 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.70 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.69 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.68 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.67 — Playable Collective synergy (2026-12-05)

- Introduced Hive Synergy and a Start Match sound.

## v1.0.66 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.65 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.64 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.63 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.62 — Match soundtrack (2026-12-05)

- Randomized match music with menu crossfades.

## v1.0.61 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.60 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.59 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.58 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.57 — Queen ending (2026-12-05)

- Added the Alien Collective Queen match ending.

## v1.0.56 — Development update (2026-12-05)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.55 — Illustrated alien cards (2026-12-05)

- Introduced illustrated Collective cards.

## v1.0.51 — Development update (2026-12-04)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v1.0.50 — Damage rebalance (2026-12-04)

- Returned to one HP of damage per point of score difference.

## v0.8.0 — Training Academy (2026-12-02)

- Interactive rulebook and guided training.

## v0.7.1 — Account recovery (2026-12-02)

- Password reset callbacks and new password form.

## v0.7.0 — Persistent accounts (2026-12-02)

- Registration, login, account recovery and progress migration.

## v0.6.4 — Onboarding (2026-12-02)

- First-launch onboarding and optional cloud sharing.

## v0.6.3 — Engagement recap (2026-12-02)

- Automatic debrief with pause, skip and manual settings.

## v0.6.2 — Development update (2026-12-02)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.6.1 — Development update (2026-12-02)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.6.0 — Connected SUITS (2026-12-02)

- Optional cloud playtest synchronization.

## v0.5.4 — Combat medals (2026-12-02)

- Combat medal gallery and revised XP prices.

## v0.5.3 — Development update (2026-12-02)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.5.2 — Development update (2026-12-02)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.5.1 — Career and arsenal (2026-12-02)

- Career mode and permanent ability store.

## v0.5.0 — Player progression (2026-12-02)

- Local profiles, XP and animated match rewards.

## v0.4.5 — Development update (2026-12-02)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.4.4 — Development update (2026-12-02)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.4.3 — Development update (2026-12-02)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.4.2 — Development update (2026-12-02)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.4.1 — Development update (2026-12-01)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.4.0 — Mobile tabletop (2026-12-01)

- Minimalist tabletop, traditional corner-index cards and compact command sheet.

## v0.3.9 — Card economy (2026-12-01)

- Minimalist UI and discard inspector.

## v0.3.8 — Development update (2026-12-01)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.3.7 — Development update (2026-12-01)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.3.6 — Development update (2026-12-01)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.3.5 — Development update (2026-12-01)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.3.4 — Development update (2026-12-01)

- A versioned development update was recorded. Detailed player-facing notes were not archived.

## v0.3.1 — Faction playtest (2026-12-01)

- Early faction-specific ability playtest.

