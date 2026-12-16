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

# Access check, 2026-12-16

Development build against the local emulators, in desktop Chrome, as the test manager. The admin's change was made directly in the emulator. The connection was cut inside the page, for the database only.

| Step | Result |
|---|---|
| Admin opens the app for the first time | The four roles are created, both projects shown |
| Manager signs in | Only the assigned project is shown |
| "See comments" switched off while the manager has a comment open | The page reloads by itself; the comment is no longer stored in the browser |
| Manager ticks a work without a connection, "Tick works" is switched off, connection returns | "Not saved: marked done: Block works · BL52 · A", the tick is undone, the tick boxes are gone |
| Data from before roles existed, opened by an admin | Roles created, assignments kept, old lists removed |
| Project manager and supervisor sign in | Only the assigned project; the supervisor has ticks, team and notes, and no editing |
| Supervisor is given a new role that only sees comments, while the app is open | The page reloads by itself; contractor names, chat and ticks are gone, and no contractor name is stored in the browser |
| Manager ticks a work without a connection, is taken off the project meanwhile, connection returns | The project is removed from the browser, the page reloads, and "Not saved: marked done: Block works · BL52 · A" stays until dismissed |

## Invoices and IR (2026-12-16, desktop Chrome, local test data)
- Invoices added, moved, edited; a repeated code refused and the text kept; Arabic name; 1500 px and 393 px wide.
- A manager saw no invoices, saw them once the rule was on, and went back to the plan when it was off.
- IR approved also ticked IR submitted.
- Not tried: a real phone, the calendar script in a real Google account.
