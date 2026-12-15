# Offline check, 2026-12-15

Production build against the local emulators, in desktop Chrome driven by a script (network cut by the browser). Not yet done on a real phone.

| Step | Result |
|---|---|
| Open once, go offline, reload | App opens, badge "Offline" |
| Tick a step and comment while offline | Both shown, badge "Offline, changes saved on this device" |
| Close the tab, reopen while still offline | Both still there |
| Go online | Both reach a second browser, badge "Synced" |
| Change offline, admin switches the person off, reconnect | Signed out, the notice names the unsaved change, project data removed from the device |

The last row first failed to name the change. It was fixed and that row was run again. The earlier rows were not run again after the fix.
