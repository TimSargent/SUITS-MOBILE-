# SUITS standalone-screen layout standard

When a screen's content fits, center the content group vertically within the available safe area, between the persistent header and any persistent action/navigation dock. Keep a sensible maximum width on wide screens.

When content does not fit, use normal top-origin vertical scrolling, with the first item visible and the last item and controls reachable. Never shrink typography, reduce card size, or hide information merely to make a group fit. Avoid fixed-height content blocks that introduce unused space.

This rule applies across factions and modes: home/profile/settings, preparation, command, collection, deck/ability management, academy, lobby, rewards/mastery, and other standalone screens.

Exceptions: dropdown/disclosure content remains attached to its trigger and expands in flow. Active battlefields preserve established card and hand geometry, and persistent navigation/actions remain anchored. Dialogs retain their own accessible centering and scroll behavior.

Use the shared screen-centering stylesheet for new standalone routes. Test with short and overflowing content on compact phones, larger phones, tablets and desktop, including expanded details, with no horizontal overflow or unreachable controls.
