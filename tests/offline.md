# Offline check, 2026-12-15

Production build against the local emulators, in desktop Chrome driven by a script (network cut by the browser). Not yet done on a real phone.

| Step | Result |
|---|---|
| Open once, go offline, reload | App opens, badge "Offline" |
| Tick a step and comment while offline | Both shown, badge "Offline, changes saved on this device" |
| Close the tab, reopen while still offline | Both still there |
| Go online | Both reach a second browser, badge "Synced" |
| Change offline, admin switches the person off, reconnect | Signed out, the notice names the unsaved change, project data removed from the device |
| Wi-Fi connected but the database unreachable | Badge "Connecting…", then "Offline", then "Synced" once it answers |
| Connection cut while leftover changes are being checked | Checked again on reconnect, nothing reported wrongly |

All rows were run on the final code, after the fixes from the review.
