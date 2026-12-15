# Northcoast Plan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Northcoast Plan page in React with the same design, real shared data in Firebase, roles, offline editing, responsive layout, popups and weighted progress.

**Architecture:** A static React app on GitHub Pages talks directly to Firestore. Pure functions in `src/logic` do every calculation. All writes go through `src/data/actions.js`, which adds a history entry to the same batch. Firestore rules enforce every permission, because there is no server.

**Tech Stack:** Node 22, Vite 8, React 19, React-Bootstrap 2.10 with Bootstrap 5.3, Firebase web SDK 13, vite-plugin-pwa 2, Vitest 5, Testing Library, `@firebase/rules-unit-testing` 6, firebase-tools 15 (emulator, needs Java 21).

**Spec:** `docs/superpowers/specs/2026-12-15-northcoast-plan-design.md`

## Global Constraints

- Keep the original design. The visual reference is `/media/omar/Data/Projects/SCAS/.superpowers/brainstorm/721566-1797341850/content/enhanced.html`, called **the mockup** below. No table or matrix view. No default Bootstrap look.
- Plain JavaScript (`.js`, `.jsx`). No TypeScript, state library, router or server code.
- Free Firebase plan only: no Cloud Storage and no Cloud Functions. Documents stay under 1 MiB.
- The repo is public. Never commit contractor names, real emails, backup or import files, the mockup, or old sign-in codes. Tests use invented names.
- Breakpoints: under 700 px, 700–1079 px, 1080 px and up.
- Interface text is in English, reusing the mockup's wording. Arabic typed by users must display correctly (`dir="auto"` on user text and inputs).
- Dates are `YYYY-MM-DD` strings or `null`, in the device's local day.
- Pages base path: `/Northcoast-contractors-plan/`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push only when the owner says so.

## Review Focus

1. **A change refused after the browser was closed.** It must be reported, not vanish silently. Pinned in Task 5.
2. **Deadline moved later, earlier, cleared, or set for the first time.** Only "later" counts as postponed. Pinned in Task 4.
3. **All weights 0, a unit with no works, or a category missing its `trades` document.** Show a sensible percentage, never `NaN`. Pinned in Task 2.
4. **Phone Back button with two popups open.** It closes only the top one and never leaves the app. Pinned in Task 7.
5. **Restoring a damaged file, a wrong file, or a file larger than one 500-write batch.** Refuse it before writing anything, or finish all of it. Pinned in Task 12.

## File Structure

Work happens in `/media/omar/Data/Projects/SCAS/Northcoast-contractors-plan`, branch `react-app`.

```
index.html  vite.config.js  package.json  .env  firebase.json
firestore.rules  firestore.indexes.json  .github/workflows/pages.yml
public/                     icon, sign-in logo
scripts/import-old.mjs      one-time: old page -> backup file
src/main.jsx  src/App.jsx  src/theme.css
src/logic/dates.js          today, days left, due status
src/logic/progress.js       category, unit and project progress; rows
src/logic/contractors.js    grouping, main contractor
src/logic/ics.js            calendar file
src/logic/backup.js         backup format, validation
src/logic/image.js          shrink a picture under the limit
src/data/firebase.js        app, auth, db, emulator switch
src/data/actions.js         every write
src/data/outbox.js          unconfirmed changes that survive a restart
src/data/DataProvider.jsx   live data + useData()
src/data/session.jsx        sign-in state + useSession()
src/ui/                     Popup, ConfirmButton, Toasts, SyncBadge
src/screens/                SignIn, Home, Project, PlanView, ContractorView, WeekView
src/popups/                 Menu, Unit, Work, EditWorks, Team, Comments, Chat, History,
                            People, Weights, ProjectSettings, ProjectEditor, Restore
tests/                      *.test.js(x); tests/rules/*.test.js run against the emulator
```

## Shared data shapes

Plain objects with `id` added from the document. These names are fixed.

```
Member     {id: email, name, role: 'admin'|'manager'|'supervisor', active}
Contractor {id, name}
Project    {id, name, description, unitWord, managers[], supervisors[], planWidth, planHeight}
Trade      {id, name, weight, order}
Unit       {id, label, building, title, rect:{x,y,w,h}, mock, pm[], sup[]}
Work       {id, unitId, tradeId, step, order, contractorIds[], done, start, deadline,
            postponed, note, updatedBy, updatedAt}
Comment    {id, unitId, tradeId|null, by, name, text, at}
Log        {id, projectId|null, by, name, text, at}
Chat       {id, by, name, text, at}
Row        {tradeId, name, weight, steps: Work[], hasSteps, done, share, contractorIds[],
            late, soon, daysLeft|null, postponed}
```

---

### Task 1: Project skeleton with the original look

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.jsx`, `src/App.jsx`, `src/theme.css`, `public/*`, `tests/app.test.jsx`
- Delete: `worker.js`, `wrangler.toml`, `github/`, `sw.js`, `manifest.webmanifest`, old `index.html`, `README.md` content (rewrite)
- Modify: `.gitignore`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `test` (Vitest, excludes `tests/rules`), `test:rules` (`firebase emulators:exec --only firestore "vitest run tests/rules"`); CSS variables and class names from the mockup.

- [ ] **Step 1: Clone and branch.** Clone `https://github.com/khaledsherif99/Northcoast-contractors-plan`, then `git switch -c react-app`. Copy `docs/` from the parent folder into the clone and commit it. From here on the clone's copy is the one to edit.
- [ ] **Step 2: Remove the files listed above. Install dependencies** at the versions in Tech Stack, plus `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono`, so fonts work offline. Add to `.gitignore`: `node_modules/`, `dist/`, `import-data/`, `*.backup.json`, `.superpowers/`, `*-debug.log`.
- [ ] **Step 3: Write the failing test** in `tests/app.test.jsx`: rendering `<App />` shows a heading named "Northcoast Plan".
- [ ] **Step 4: Run** `npm test`. Expected: FAIL.
- [ ] **Step 5: Implement** a minimal `App.jsx`. Build `theme.css` from the two `<style>` blocks in the mockup (the second holds the responsive layer and popups), after the Bootstrap import. Map Bootstrap's variables to the originals: `--bs-body-bg: var(--bg)`, `--bs-body-color: var(--fg)`, `--bs-primary: var(--ac)`, `--bs-border-color: var(--ln)`, `--bs-modal-bg: var(--sf)`. Dark mode follows the device, as today. Vite `base` is `/Northcoast-contractors-plan/`.
- [ ] **Step 6: Run** `npm test && npm run build`. Expected: PASS, and `dist/index.html` refers to assets under the base path.
- [ ] **Step 7: Commit** `start React app with the original theme`.

### Task 2: Calculations

**Files:**
- Create: `src/logic/dates.js`, `src/logic/progress.js`, `src/logic/contractors.js`
- Test: `tests/dates.test.js`, `tests/progress.test.js`, `tests/contractors.test.js`

**Interfaces:**
- Produces:
  - `todayIso(now = new Date()): string`; `daysLeft(deadline, today): number`
  - `dueStatus(work, today): 'late'|'soon'|null`
  - `buildRows(works, trades, unitId, today): Row[]`, ordered by trade `order`
  - `unitProgress(rows): number` and `projectProgress(units, works, trades, today): number`, both 0..1, rounded only for display
  - `weightShares(trades): Map<tradeId, number>`
  - `unitFlags(rows): {late, soon, problem}` as counts of steps
  - `mainContractor(rows): contractorId|null`; `groupByContractor(works, trades, units, contractors)` returning `[{contractor, pending, total, jobs: [{trade, units: [{unit, done}]}]}]` sorted by name

- [ ] **Step 1: Write the failing tests** with these cases:

```js
// progress: weights 3, 5, 2. Block works done, Plastering 2 of 3 steps, Painting open
expect(unitProgress(rows)).toBeCloseTo((3 + 5 * 2 / 3) / 10)
expect(plastering.done).toBe(false)            // 2 of 3 steps
expect(plasteringAllSteps.done).toBe(true)     // 3 of 3 steps
expect(unitProgress([])).toBe(0)
expect(unitProgress(rowsAllWeightZero)).toBe(0)
expect(buildRows(worksWithUnknownTrade, [], 'u1', today)[0].weight).toBe(1)
expect(projectProgress([], [], [], today)).toBe(0)
// project = plain average of units, so units at 1 and 0 give 0.5
// a category the unit does not have is left out of that unit's total weight
// dates, today = 2026-12-15
expect(dueStatus({done: false, deadline: '2026-12-14'}, today)).toBe('late')
expect(dueStatus({done: false, deadline: '2026-12-15'}, today)).toBe('soon')
expect(dueStatus({done: false, deadline: '2026-12-18'}, today)).toBe('soon')
expect(dueStatus({done: false, deadline: '2026-12-19'}, today)).toBe(null)
expect(dueStatus({done: true, deadline: '2026-12-01'}, today)).toBe(null)
expect(daysLeft('2027-01-01', '2026-12-31')).toBe(1)
// problem: an open or finished step with postponed >= 3
// mainContractor: most steps wins, a tie goes to the first name alphabetically
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, modules missing.
- [ ] **Step 3: Implement** the functions. `hasSteps` is true when any work in the row has a non-empty `step`. `share` is done steps ÷ steps. Calculate days in UTC from the date parts, so daylight saving cannot shift them.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `add progress, deadline and contractor calculations`.

### Task 3: Database rules

**Files:**
- Create: `firestore.rules`, `firestore.indexes.json`, `firebase.json`
- Test: `tests/rules/rules.test.js`

**Interfaces:**
- Produces: the permission model every later task relies on.

| Path | Read | Write |
|---|---|---|
| `members/{email}` | own document (confirmed email only); list: admin | admin; nobody may change or delete their own |
| `contractors/{id}` | active | create, update: admin or a manager of any project; delete: nobody |
| `projects/{id}` | active | admin; its managers may update everything except `managers` and `supervisors` |
| `…/images, units, trades` | active | admin, its managers |
| `…/works/{id}` | active | admin, its managers; its supervisors may change only `done`, `updatedBy`, `updatedAt` |
| `…/comments/{id}` | active | create: admin, its managers and supervisors, as themselves; delete: author or admin |
| `log/{id}` | own entries; admin all | create as yourself; no update or delete |
| `chat/{id}` | active | create as yourself; delete: author or admin |

- [ ] **Step 1: Write the failing tests:** one allowed and one refused case for every cell above, for admin, own-project manager, other manager, own-project supervisor and an unassigned member. Add these refusals: signed out; unconfirmed email; no `members` entry; `active: false`; supervisor changing `deadline` together with `done`; comment or chat with another person's `by` or `name`; text over 500 characters; `at` that is not the request time; manager adding themselves to another project; project manager editing `supervisors`; admin setting their own `active` to false. Add these allowed cases: an admin restoring a comment, chat message and log entry with the original author and time; reading a `log` or `chat` document that does not exist (needed by Task 5).
- [ ] **Step 2: Run** `npm run test:rules`. Expected: FAIL.
- [ ] **Step 3: Implement the rules.** Helpers: `signedIn()` requires `email_verified`; `me()` gets `members/$(request.auth.token.email.lower())`; `active()`, `admin()`, `manages(p)`, `supervises(p)`. "As yourself" means `by` equals the email, `name` equals `me().name`, and `at == request.time`. For "a manager of any project" check `me().role == 'manager'`. A person counts as a project's manager only if their role is `manager` **and** they are in its `managers`; supervisors work the same way. The reads for a missing document need `resource == null ||`.
- [ ] **Step 4: Indexes:** `log` on `by` ascending with `at` descending; turn off single-field indexing for `images.data`.
- [ ] **Step 5: Run** `npm run test:rules`. Expected: PASS.
- [ ] **Step 6: Commit** `add Firestore rules with tests`.

### Task 4: Every write in one place

**Files:**
- Create: `src/data/firebase.js`, `src/data/actions.js`
- Test: `tests/actions.test.js` (pure helpers), `tests/rules/actions.test.js` (emulator)

**Interfaces:**
- Consumes: Task 3 rules.
- Produces:
  - `firebase.js`: `app, auth, db`. Uses `persistentLocalCache` with `persistentMultipleTabManager`. Connects to the emulators when `VITE_EMULATOR=1`.
  - `deadlineChange(work, newDeadline): {deadline, postponed}`
  - `makeActions({db, member, onCommit})`, where every action returns immediately and calls `onCommit({checkPath, label, promise})`. `checkPath` is the action's `log` document, or the message itself for chat.
  - Works: `setDone(p, work, done)`, `setContractors(p, work, ids)`, `setStart(p, work, date)`, `setDeadline(p, work, date)`, `clearDates(p, works)`, `addWork(p, unit, tradeName)`, `addSteps(p, unit, row, names)`, `renameStep`, `removeStep(p, work)`, `removeCategory(p, unit, row)`, `renameTrade(p, trade, name)`, `setWeight(p, trade, weight)`
  - Others: `addContractor(name): id`, `renameContractor(contractor, name)`, `addTeamName(p, unit, 'pm'|'sup', name)`, `removeTeamName`, `addComment(p, {unitId, tradeId, text})`, `deleteComment`, `sendChat(text)`, `deleteChat`, `saveMember`, `saveProject`, `createProject({project, image, units, tradeNames})`, `setImage(p, slot, data)`, `deleteProject(p)`

- [ ] **Step 1: Write the failing tests:**

```js
deadlineChange({deadline: '2026-12-10', postponed: 1}, '2026-12-12') // postponed 2
deadlineChange({deadline: '2026-12-10', postponed: 1}, '2026-12-08') // postponed 1
deadlineChange({deadline: null, postponed: 0}, '2026-12-12')         // postponed 0
deadlineChange({deadline: '2026-12-10', postponed: 1}, null)         // postponed 1
```

  Emulator tests: `setDone` as supervisor saves and adds one log entry; `addSteps` on a plain work keeps its contractor and dates on the first new step and leaves the category not done; `addSteps` on a category with steps appends; removing the last named step leaves one plain, unfinished work; `addWork` with an existing category name, ignoring capitals, reuses that trade, and refuses if the unit already has it; `renameTrade`, `addContractor` and `renameContractor` refuse a duplicate name, ignoring capitals; `setWeight` refuses negatives and non-numbers; `deleteProject` removes every subcollection of a project with 600 works, and the project document last.
- [ ] **Step 2: Run** `npm test; npm run test:rules`. Expected: FAIL.
- [ ] **Step 3: Implement.** Each action is one `writeBatch` containing the change and its log entry, so both succeed or neither does. Log wording follows the mockup ("marked done: …", "deadline of …"). Update single fields, never whole documents. Use `increment(1)` for postponed. `deleteProject` needs a connection, reads with `getDocsFromServer` and deletes in chunks of 450.
- [ ] **Step 4: Run both test commands.** Expected: PASS.
- [ ] **Step 5: Commit** `add data actions with history`.

### Task 5: Sign-in, live data and honest syncing

**Files:**
- Create: `src/data/session.jsx`, `src/data/DataProvider.jsx`, `src/data/outbox.js`, `src/ui/SyncBadge.jsx`, `src/ui/Toasts.jsx`, `src/screens/SignIn.jsx`
- Modify: `src/App.jsx`
- Test: `tests/outbox.test.js`, `tests/signin.test.jsx`, `tests/syncbadge.test.jsx`

**Interfaces:**
- Consumes: Task 4 `makeActions`.
- Produces:
  - `useSession(): {state: 'loading'|'signedOut'|'unverified'|'noAccess'|'ready', member, signOut()}`
  - `useData(): {projects, units, works, trades, contractors, actions, can}`, with `units`, `works` and `trades` as objects keyed by project id, and `can = {admin, edit(p), tick(p), comment(p)}`
  - `useComments(projectId, unitId)`, `useChat()`, `useLog()`, `useMembers()`, `useImages(projectId)`: each listens only while mounted; chat and log load the latest 100
  - `createOutbox(storage): {add({checkPath, label}), done(checkPath), list()}`; `settleOutbox(outbox, existsOnServer): Promise<string[]>` returning the labels that were refused
  - `useToast(): (text) => void`

- [ ] **Step 1: Write the failing tests:**
  - Outbox: an entry survives creating a new outbox on the same storage; `settleOutbox` returns only labels whose `checkPath` is missing on the server, and empties the list; if the server cannot be reached the list stays.
  - Badge: "Synced" when online with nothing waiting; "Saving…" when online with changes waiting; "Offline, changes saved on this device" when offline with changes waiting; "Offline" when offline with none.
  - Sign-in: wrong details show "Email or password is not correct."; "First time? Create your password" opens the create form; an unconfirmed person sees "Confirm your email" with Resend and "I've confirmed"; a person without access sees "Ask an admin to add you."
- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Lowercase and trim emails. "I've confirmed" reloads the user and calls `getIdToken(true)`. On start, `waitForPendingWrites`, then `settleOutbox` with `getDocFromServer`; show one toast per refusal: "Not saved: {label}". A commit refused while the app is open shows the same toast. If the member is switched off or removed according to the server (`!metadata.fromCache`), call `terminate`, `clearIndexedDbPersistence`, sign out and reload. `signOut` does the same, warning first if changes are waiting: "Some changes have not been sent yet. Signing out will lose them."
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `add sign-in, live data and sync status`.

### Task 6: Starting data

**Files:**
- Create: `scripts/import-old.mjs`, `src/logic/backup.js`
- Test: `tests/import.test.js`, `tests/backup.test.js`

**Interfaces:**
- Produces:
  - Backup format: `{version: 1, exportedAt: ISO string, docs: [{path, data}]}`, with timestamps stored as `{"$ts": millis}`
  - `encodeDocs(docs)`, `decodeDocs(backup)`, `checkBackup(text): {ok: true, backup} | {ok: false, error}`
  - `node scripts/import-old.mjs <old-index.html> <out.backup.json>`; exports `convert(D, images): backup`

- [ ] **Step 1: Write the failing tests** with a small invented old-format project. "Ann & Bob" becomes two contractors; "ann" and "Ann" become one; `electric first fix` becomes trade Electric with step First fix plus empty Second fix and Final fix; `final plaster ceiling` and `final plasterwalls` become Plastering steps Final ceiling and Final walls with their own contractors; every weight is 1; every deadline is null. `checkBackup` refuses text that is not JSON, a missing or different `version`, an empty `docs`, and any path outside the known collections. `decodeDocs(encodeDocs(x))` equals `x`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Take `const D=` from the old page, the two plan images, and the `BG` pictures as each project's `cover` image. Spec section 11 has the mapping. Stop with an error unless: Almond has 16 units, 192 works and 45 done; Sea Front has 18 units, 126 works and 0 done.
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Then `git show main:index.html > import-data/old.html` and run the script into `import-data/start.backup.json`. Expected: it prints both sets of totals. `git status` shows neither file.
- [ ] **Step 5: Add** `npm run dev:local`, which starts the Firestore and Auth emulators, loads `import-data/start.backup.json` if it is there, creates three invented test people (one per role, email confirmed) and starts Vite with `VITE_EMULATOR=1`. Keep the test sign-ins in `scripts/dev-people.json`.
- [ ] **Step 6: Commit** `add starting data import and local test setup`.

### Task 7: Popups and Home

**Files:**
- Create: `src/ui/Popup.jsx`, `src/ui/ConfirmButton.jsx`, `src/screens/Home.jsx`, `src/popups/Menu.jsx`
- Modify: `src/App.jsx`
- Test: `tests/popup.test.jsx`, `tests/home.test.jsx`

**Interfaces:**
- Produces:
  - `<Popup title subtitle onClose sheet?>`, built on React-Bootstrap `Modal`. It slides up from the bottom under 700 px and is centred above that. `sheet` leaves the page visible behind it on phones.
  - `<ConfirmButton label confirmLabel onConfirm>`: the second tap within 3 seconds confirms
  - `App` state `{projectId, tab}`, kept in the URL hash as `#/projectId/tab`

- [ ] **Step 1: Write the failing tests:** Escape, × and a tap outside each close; with two popups open, `history.back()` closes only the top one; closing with × leaves no extra history entry; focus returns to the opening button. `ConfirmButton` ignores a single tap and resets after 3 seconds. Home shows each project's weighted percentage and late count, and "Add project" only for admins.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Each popup pushes one history entry when it opens. Menu items and who sees them come from spec sections 6 and 8. Items for later tasks appear when their task adds them.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Compare** Home with the mockup through `npm run dev:local` at 390, 820 and 1440 px, light and dark. Fix differences.
- [ ] **Step 6: Commit** `add popups, menu and home screen`.

### Task 8: Project screen and plan

**Files:**
- Create: `src/screens/Project.jsx`, `src/screens/PlanView.jsx`, `src/logic/image.js`
- Test: `tests/plan.test.jsx`, `tests/image.test.js`

**Interfaces:**
- Consumes: `buildRows`, `unitProgress`, `unitFlags`, `mainContractor`, `useImages`.
- Produces: `<PlanView projectId onUnit(unitId) selected>`; `fillFor(rows, {trade, mode}): {color, label}`; `shrinkImage(file): Promise<{data, width, height}>`, at most 1000 px wide and under 900,000 characters

- [ ] **Step 1: Write the failing tests:** colour bands change at 20, 40 and 60%; picking a trade labels units "done", the contractor's first name, "—" or "n/a"; a unit with a late or problem step shows the marker; units open by click, Enter and Space, and their accessible name includes the percentage; the button row holds exactly Home, Chat and History; photo buttons appear only with `can.edit`. `shrinkImage` lowers quality, then width, until it fits.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** from the mockup's plan markup, with colours and legend unchanged. The left column is sticky from 1080 px. Opening a unit scrolls it into view.
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Compare with the mockup at the three widths.
- [ ] **Step 5: Commit** `add project screen and plan`.

### Task 9: Unit and work popups

**Files:**
- Create: `src/popups/Unit.jsx`, `Work.jsx`, `EditWorks.jsx`, `Team.jsx`, `Comments.jsx`, `Weights.jsx` (all in `src/popups/`)
- Test: `tests/unit.test.jsx`, `tests/editworks.test.jsx`, `tests/weights.test.jsx`

**Interfaces:**
- Consumes: Task 4 actions, `Popup`, `ConfirmButton`, `useComments`.
- Produces: `<Unit projectId unitId onClose>`; `<Comments projectId unitId tradeId>`; `<Weights projectId onClose>`

- [ ] **Step 1: Write the failing tests:**
  - Tapping the tick of a category with 2 of 3 steps done saves nothing, opens its popup and shows "Finish all steps first. Left: Final walls".
  - Ticking the last step shows the category as done. Adding a step shows it as not done.
  - A category without steps is ticked directly.
  - A supervisor can tick and comment, and sees contractor and dates as plain text, with no Edit works or Reset dates.
  - An unassigned member sees no tick buttons and no comment box.
  - Each step shows its own contractor and dates.
  - Edit works adds, renames and removes; removing needs two taps. Renaming a category says "This renames it in the whole project."
  - Weights 3, 5 and 2 show 30%, 50% and 20%. An empty or negative value is not saved and shows "Enter 0 or more". All zeros show "Nothing counts towards progress."
- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** with the mockup's grouping, warnings, tags and quick step buttons. The contractor field suggests existing names, allows several, and adds a new one when typed. Text fields save on blur or Enter, and incoming updates never overwrite a field being typed in.
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Compare with the mockup at the three widths.
- [ ] **Step 5: Commit** `add unit, work, team and weight popups`.

### Task 10: By contractor, This week, Chat and History

**Files:**
- Create: `src/screens/ContractorView.jsx`, `src/screens/WeekView.jsx`, `src/popups/Chat.jsx`, `src/popups/History.jsx`
- Test: `tests/contractorview.test.jsx`, `tests/week.test.jsx`, `tests/chat.test.jsx`

**Interfaces:**
- Consumes: `groupByContractor`, `dueStatus`, `useChat`, `useLog`.

- [ ] **Step 1: Write the failing tests:** search matches contractor, trade or unit; renaming to a name in use shows "This name is already used"; This week lists problems, overdue and due soon, most urgent first, and shows "3×" for a step postponed three times; tapping an entry opens that unit on the plan; the tab badge counts late plus due soon; only the author or an admin sees Delete on a message; a non-admin sees "My changes" and an admin sees "Change log", each with the project's name; "Reset all dates" shows only with `can.edit`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** from the mockup.
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Compare with the mockup at the three widths.
- [ ] **Step 5: Commit** `add contractor, week, chat and history views`.

### Task 11: People and projects

**Files:**
- Create: `src/popups/People.jsx`, `src/popups/ProjectSettings.jsx`, `src/popups/ProjectEditor.jsx`
- Test: `tests/people.test.jsx`, `tests/projecteditor.test.jsx`

**Interfaces:**
- Consumes: `saveMember`, `saveProject`, `createProject`, `deleteProject`, `shrinkImage`, `useMembers`.

- [ ] **Step 1: Write the failing tests:** People adds an email in lowercase, refuses an invalid or existing one, and disables role and off-switch on your own row; project settings let an admin pick managers and supervisors from active members of that role, and a manager edit only name, description and unit word; the project editor refuses a missing name, missing plan, no units, a duplicate unit name and a box under 8 units wide; a new project starts with the listed categories at weight 1; deleting needs two taps and offers "Download backup first".
- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Keep the mockup's two-corner marking.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `add people and project management`.

### Task 12: Backup, restore and calendar

**Files:**
- Create: `src/logic/ics.js`, `src/data/backupIo.js`, `src/popups/Restore.jsx`
- Modify: `src/popups/Menu.jsx`
- Test: `tests/ics.test.js`, `tests/rules/backup.test.js`

**Interfaces:**
- Consumes: Task 6 backup format.
- Produces: `toIcs(project, works, trades, units, contractors): string`; `exportAll(db): Promise<backup>`; `restoreAll(db, backup, myEmail, onProgress): Promise<{written, skipped}>`

- [ ] **Step 1: Write the failing tests:** calendar events are all-day, only for unfinished works with a deadline, keep the same `UID` on each export, and escape commas, semicolons and line breaks; export then restore into an empty database gives equal data for a project with 1,200 documents; restore skips the admin's own `members` entry; documents added since stay; a file refused by `checkBackup` writes nothing; a restore cut off halfway can be run again and finishes.
- [ ] **Step 2: Run** `npm test; npm run test:rules`. Expected: FAIL.
- [ ] **Step 3: Implement.** Calendar lines are folded at 75 bytes and end in CRLF. Export reads from the server. Restore writes in chunks of at most 450 documents and 5 MB, with parents before children, and shows progress. The popup shows the file's date and document count before the confirm tap.
- [ ] **Step 4: Run both test commands.** Expected: PASS.
- [ ] **Step 5: Commit** `add backup, restore and calendar export`.

### Task 13: Works without signal

**Files:**
- Modify: `vite.config.js`, `src/main.jsx`
- Create: `tests/offline.md` (hand-test record)

- [ ] **Step 1: Configure** vite-plugin-pwa: file name `sw.js`, the original manifest values (name "Northcoast Plan", short name "Northcoast", theme `#1d5f8e`), the existing icon resized to 192 and 512 px, `registerType: 'prompt'`. A new version shows the toast "New version ready" with a Reload button, so nobody loses typing.
- [ ] **Step 2: Run** `npm run build`. Expected: `dist/sw.js` and the manifest exist, with scope `/Northcoast-contractors-plan/`.
- [ ] **Step 3: Hand-test in Chrome** with a build connected to the emulators, and write each result in `tests/offline.md`: open once; go offline; reload; tick a step and add a comment; close the tab; reopen while still offline (both changes there, badge right); go online (both reach a second browser). Then repeat, with an admin switching the person off before they reconnect: the change is reported as not saved, and the device is cleared.
- [ ] **Step 4: Run** `npm test && npm run test:rules && npm run build`. Expected: PASS.
- [ ] **Step 5: Commit** `make the app work offline`.

### Task 14: Test site

**Files:**
- Create: `.github/workflows/pages.yml`, `.env`, `README.md`, `docs/firebase-setup.md`

- [ ] **Step 1: Write `docs/firebase-setup.md`** for a non-specialist: create the project on a personal account; create Firestore in a European location; turn on email/password sign-in; register a web app and copy its settings; add `omarayman85.github.io` to the allowed domains; run `npx firebase deploy --only firestore`; add the first admin's `members` entry by hand (document ID is the lowercase email; fields `name`, `role: admin`, `active: true`).
- [ ] **Step 2: Owner does the setup** and sends the web app settings. They go in `.env` as `VITE_FIREBASE_*`. These settings are public by design; the rules protect the data.
- [ ] **Step 3: Write `pages.yml`:** on push to `react-app`, run `npm ci`, `npm test`, `npm run test:rules`, `npm run build`, then publish `dist` to Pages.
- [ ] **Step 4: Ask the owner for a clear yes**, then fork the repo to `OmarAyman85`, set the fork's Pages source to GitHub Actions, allow the `react-app` branch in the `github-pages` environment, and push the branch.
- [ ] **Step 5: Check** `https://omarayman85.github.io/Northcoast-contractors-plan/`. The owner creates their password and confirms their email, then loads `start.backup.json` with Restore. Almond shows 20% and Sea Front 0%.
- [ ] **Step 6: Hand-test** on a real Android phone and a real iPhone, with two people editing at once, and the by-hand list in spec section 13. Fix what fails, with a test for each fix where possible.
- [ ] **Step 7: Give the owner the test link** and the contractor lists to compare. Stop here. Going live (spec section 12) needs the owner's approval and Khaled.
