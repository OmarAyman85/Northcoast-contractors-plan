# Offline check, 2026-12-15

Production build against the local emulators, in desktop Chrome driven by a script (network cut by the browser). Not yet done on a real phone.

| Step | Result |
|---|---|
| Open once, go offline, reload | App opens, badge "No internet" |
| Tick a step and comment while offline | Both shown, badge "No internet. Your changes are kept here and sent later" |
| Close the tab, reopen while still offline | Both still there |
| Go online | Both reach a second browser, no badge |
| Change offline, admin switches the person off, reconnect | Signed out, the notice names the unsaved change, project data removed from the device |
| Wi-Fi connected but the database unreachable | Badge "Connecting…", then "No internet", then no badge once it answers |
| Connection cut while leftover changes are being checked | Checked again on reconnect, nothing reported wrongly |

All rows were run on the final code, after the fixes from the review.
