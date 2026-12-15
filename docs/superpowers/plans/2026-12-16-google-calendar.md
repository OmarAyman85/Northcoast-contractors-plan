# Google Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every deadline appears, moves and disappears by itself in the Google Calendar of the contractor and the project team it concerns.

**Architecture:** The app stores Gmail addresses in an admin-only collection, `gmails`. One Google Apps Script file runs every 15 minutes in the account that owns Firebase. It reads Firestore over REST, works out which calendars, shares and events should exist, compares that with what does exist, and sends only the differences. The comparison is plain functions, tested here without Google.

**Tech Stack:** The app as it is (React 19, Firebase 13, Vitest 5) and Google Apps Script (V8) with the Firestore and Calendar REST APIs. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-google-calendar-design.md`. Section numbers below refer to it.

## Global Constraints

- Branch `react-app`. Commit locally. Push only to the `test` remote, and only after the owner says yes. Never push to `origin`.
- The repo is public: no real names, emails or keys in it, including in the script and its tests.
- Only admins read or write Gmail addresses. History never shows an address, because other roles may see History.
- The project calendar never shows contractor names.
- The script changes only calendars it created, whose IDs it keeps in its own script properties.
- A read that fails stops the run. It never counts as "nothing there".
- Free limits of a Gmail account: 90 minutes of scheduled running a day, 6 minutes a run, 20,000 web requests a day, 5,000 new events a day. Firestore: 50,000 reads a day.
- Plain words on screen. Keep the original look.

## Review Focus

1. **A run stopped by the time limit or an error halfway.** The next run finishes it; no duplicate events or calendars. Pinned in Tasks 3 and 4.
2. **A read that fails or returns only its first page.** Nothing is deleted. Pinned in Task 4.
3. **A work assigned to two contractors.** It is in both calendars, and neither shows the other's name. Pinned in Task 3.
4. **An event that was deleted and must come back** (a work reopened). Google remembers deleted event IDs, so it must be restored, not added again. Pinned in Tasks 3 and 4.
5. **The same Gmail for two people, or for a contractor who is also on the team.** Each calendar is shared with it once. Pinned in Task 3.

## File Structure

```
calendar/proof.gs            the small test of section 7; deleted in Task 5
calendar/Code.gs             the script: logic first, then reading and writing
calendar/appsscript.json     its permissions
src/data/actions.js          setGmail
src/data/DataProvider.jsx    useGmails (admins only)
src/popups/People.jsx  src/screens/ContractorView.jsx  src/ui/fields.jsx    the Gmail field
firestore.rules  src/logic/backup.js  src/data/backupIo.js    the new collection
tests/calendar.test.js  tests/gmail.test.jsx    NEW
docs/calendar-setup.md       what the owner of the Google account does
```

---

### Task 1: Prove it with one Gmail

The owner asked for everything to be built while they are away, so Tasks 2 to 4 are built before this has run. `install` is not run until it passes (section 7). `calendar/proof.gs` and `calendar/appsscript.json` exist already; the owner of the Google account runs them, following the notes at the top of the file.

- [ ] **Step 1:** `readDatabase` says `Database: OK, N projects`.
- [ ] **Step 2:** `shareCalendar` creates `SCAS – test` with one event and shares it. Write down what the person receives and taps, on a computer and on a phone.
- [ ] **Step 3:** `moveEvent`: the event moves in the person's calendar. Write down how long it took.
- [ ] **Step 4:** `stopSharing`: the calendar leaves the person's list. Then `cleanUp` deletes it.
- [ ] **Step 5:** Put the results in `docs/calendar-setup.md`. If any step fails, stop and go back to the owner with the approaches in section 3.

---

### Task 2: Gmail addresses in the app

**Files:** Modify `firestore.rules`, `src/data/actions.js`, `src/data/DataProvider.jsx`, `src/logic/backup.js`, `src/data/backupIo.js`, `src/popups/People.jsx`, `src/screens/ContractorView.jsx`, `src/ui/fields.jsx`, `tests/helpers.jsx`. Test `tests/gmail.test.jsx`, `tests/rules/access.test.js`, `tests/rules/backup.test.js`, `tests/backup.test.js`.

**Interfaces, produces:**
- Documents `gmails/{id}`, where `id` is a member's email or a contractor's ID: `{ kind: 'person' | 'contractor', gmail: string }`, lowercase.
- `actions.setGmail(kind, { id, name }, text)`: trims and lowercases. Empty deletes the document. An invalid address throws `Check the Gmail address.` History: `changed the calendar address of <name>`.
- `useGmails(): { [id]: gmail }`, which asks for nothing unless `can.admin`.
- `GmailField({ kind, person })` in `src/ui/fields.jsx`, built on `SavedInput`, labelled `Gmail for <name>'s calendar`.

- [ ] **Step 1: Write the failing tests**
  - Rules: an admin reads, lists, writes and deletes `gmails/x`. A manager with every rule on, and someone switched off, can do none of these.
  - Backup: `gmails` is exported and restored. `gmail: 5` and an unknown `kind` are refused. A file without `gmails` still restores.
  - Screens: the field is in People for every person including yourself, and in By contractor for admins only. Typing ` Ann@Gmail.com ` and leaving calls `setGmail('contractor', contractor, ' Ann@Gmail.com ')`. Clearing it calls `setGmail` with `''`. `useGmails` is not called for a manager with every rule on.
  - Action: the cases listed under Interfaces, and that the History text holds no address.
- [ ] **Step 2:** Run `npm test` and `npm run test:rules`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** The rule is `match /gmails/{id} { allow read, write: if admin(); }`. Reuse the email pattern in `People.jsx`.
- [ ] **Step 4:** Run both again. Expected: PASS. Look at People and By contractor at 1500 px and 375 px.
- [ ] **Step 5:** Commit `let admins add a gmail for the calendar`.

---

### Task 3: What each calendar should contain

**Files:** Create `calendar/Code.gs` (logic part). Test `tests/calendar.test.js`.

The file has no imports or exports, because Apps Script has none. The test loads it with `new Function(text + '; return { wanted, differences, eventId }')()`.

**Interfaces, produces:**
- `wanted({ projects, members, contractors, gmails, units, trades, works })` returns a list of `{ key, name, gmails: [], events: { [eventId]: { date, title } } }`.
  - `projects`, `members`, `contractors`, `gmails` are lists of `{ id, ...fields }`; `units`, `trades`, `works` are `{ [projectId]: list }`.
  - `key` is `c:<contractorId>` or `p:<projectId>`. A calendar nobody receives is not in the list.
  - A title is `<trade> – <step> · <unit title> · <project name>`, without the step part when there is none.
- `eventId(projectId, workId)`: the characters' codes in hexadecimal, joined by `g`. Google allows only 0-9 and a-v.
- `differences(want, have)`, where `have` is `{ name, gmails, events: { [id]: { date, title, gone } } }` or null, returns a list of steps: `{ do: 'create' | 'rename' | 'share' | 'unshare' | 'put' | 'remove' | 'delete', ... }`, with `create` first.

- [ ] **Step 1: Write the failing tests**, one for each row of both tables in section 5, and:
  - A finished work, a work without a deadline, and a work whose unit is missing are left out.
  - A work with two contractors is in both calendars. No title holds a contractor's name.
  - A person who is switched off, or not ticked, is not in a project's `gmails`, even if their role covers every project.
  - An active admin with a Gmail is in every project's `gmails`; a switched-off one in none.
  - The same Gmail twice in one calendar is listed once, ignoring capitals.
  - Two works with the same name on one unit have different IDs.
  - `differences` of two equal states is empty. After applying the first half of the steps, calling it again gives exactly the rest.
  - An event marked `gone` that is wanted again gives one `put`.
  - `unshare` is never given for the owner's own address.
- [ ] **Step 2:** Run `npx vitest run tests/calendar.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run it again. Expected: PASS.
- [ ] **Step 5:** Commit `work out what each calendar should contain`.

---

### Task 4: Reading and writing

**Files:** Modify `calendar/Code.gs`, `calendar/appsscript.json`. Test `tests/calendar.test.js`.

**Interfaces, produces:** `run()` (every 15 minutes), `runAll()` (each night), `install()` (creates both timers once, removing older ones), `removeAll()` (stops the timers and deletes every calendar it made). `request(method, url, body)` is the only function that reaches the web, so tests replace it.

How a run works:
1. Take the script lock; if another run holds it, stop.
2. Read the newest `log` entry. If its ID equals the saved one, stop. `runAll` skips this check. Restoring a backup may not add a newer entry, so the nightly run picks that up.
3. Read `projects`, `members`, `contractors` and `gmails` in full, following `nextPageToken`. In each project that needs a calendar or has a contractor with one, read `units`, `trades`, and only the `works` with `deadline > ''`.
4. For each calendar, read its name, shares and events, also following `nextPageToken` and including deleted ones. Apply `differences`. Save a new calendar's ID straight after creating it.
5. After 5 minutes, stop without saving the log ID, so the next run continues. Save it only when everything is applied.

- [ ] **Step 1: Write the failing tests** with a fake `request` and fake script properties:
  - Nothing changed since last time: one request in all.
  - Two pages of works are both used.
  - A 500 or 403 on any read: the run throws, no write is sent, and the log ID is not saved.
  - Stopped after the third write: the next run ends in the right state, with one calendar and no event twice.
  - An event that Google says was deleted is restored with an update; a new one is inserted after a 404.
  - A calendar someone deleted by hand is created again.
  - 429 or a usage limit: the run stops quietly and continues next time.
  - No request ever names a calendar that is not in the saved list.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement**, with the request details proven in Task 1.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `add the calendar script`.

---

### Task 5: Setup guide and going live

**Files:** Create `docs/calendar-setup.md`. Modify `README.md`. Delete `calendar/proof.gs`.

- [ ] **Step 1:** Write the guide for the owner of the Google account: paste, approve, run `install`, what to do if Google reports a failure, and how to stop everything with `removeAll`. Add what a contractor or team member does when the calendar arrives.
- [ ] **Step 2:** Run `npm test && npm run test:rules && npm run build`. Expected: all pass.
- [ ] **Step 3:** Commit `document the calendar setup`.
- [ ] **Step 4: Going live. Stop and ask the owner first.** It goes together with Roles and access, because it uses each project's list of people. Publish the rules, push to `test`, let an admin open the app once, then paste the script and run `install`.
- [ ] **Step 5: By hand**, with one contractor and one team member: every row of the second table in section 5.
