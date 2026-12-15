# Roles and Access Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The admin decides in the app what each role sees and does, adds and removes roles, and the database enforces it.

**Architecture:** Each role is one document, `roles/{id}`, holding a map of 15 rules. `firestore.rules` looks up the person's role on every request. The app reads the same document through one function, `may(rule, projectId)`, which every screen uses instead of role names.

**Tech Stack:** React 19, React-Bootstrap 2.10, Firebase 13 (Firestore, Auth), Vite 8, Vitest 5, Firestore emulator (Java 21). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-roles-and-access-design.md`. Section numbers below refer to it.

## Global Constraints

- Branch `react-app`. Commit locally. Push only to the `test` remote, and only after the owner says yes. Never push to `origin`.
- The repo is public: no real names, emails or backup files in it.
- Keep the original look. Reuse `Popup`, `ConfirmButton`, `.chip`, `.seg`, `.sec`, `.prow`. No table view.
- Plain words on screen. Never "permission denied", "sync", "document".
- Rule keys and starting values are exactly those in section 3. A missing rule, role or person means no.
- The role id `admin` gives full rights. `roles/admin` never grants anything.
- A hidden feature is not shown at all, never greyed out.
- Every commit leaves `npm test` and `npm run test:rules` passing. End commit messages with the attribution line given in the session.

## Review Focus

1. **A change made offline, then refused because the rule was switched off meanwhile.** It is reported as "Not saved", not lost silently. Pinned in Task 4.
2. **A person whose role was removed, or whose role document has not arrived.** They see a clear message, never a crash or someone else's rights. Pinned in Tasks 1 and 4.
3. **Two admins editing the same role at once.** Saving writes only the switches that were changed, so neither undoes the other. Pinned in Task 3.
4. **A project created by someone who is not an admin.** It opens for them right away, although its live lists start before the server has saved it. Pinned in Task 4.
5. **A project or backup from the old version, without `people`.** It is treated as having nobody assigned until converted, and never stops a screen. Pinned in Tasks 1 and 3.

## File Structure

```
src/logic/access.js          NEW  the 15 rules, starting roles, needs, may(), conversion from the old lists
src/data/setupAccess.js      NEW  first-time setup, run by an admin
src/data/useAccess.js        NEW  live roles, what was lost since last time
src/popups/Access.jsx        NEW  Roles and access
firestore.rules                   enforcement
src/data/actions.js               role actions; createProject writes people and createdBy
src/data/backupIo.js  src/logic/backup.js     roles in backups, old files converted
src/data/DataProvider.jsx  src/data/session.jsx    lists limited by access, refresh()
src/popups/*, src/screens/*, src/ui/NavBar.jsx     use may()
tests/access.test.js  tests/access.test.jsx  tests/rules/access.test.js    NEW
```

---

### Task 1: The list of rules

**Files:** Create `src/logic/access.js`. Test `tests/access.test.js`.

**Interfaces, produces:**
- `RULES: {key, group: 'where'|'see'|'do', text, needs?: key, note?: string, project: boolean}[]` in the order of section 3. `project` is true for rules about what is inside a project: `seeComments`, `tick`, `comment`, `works`, `assign`, `dates`, `weights`, `details`, `deleteProjects`.
- `STARTING_ROLES: {id, name, order, rules}[]`: `admin` (rules `{}`), `projectManager`, `manager`, `supervisor`. `rules` holds only the keys that are on, as `true`.
- `setRule(rules, key, on): rules`, a new object with the needs applied both ways.
- `makeCan(member, roles, projects): { admin: boolean, may(key, projectId?): boolean, onProject(projectId): boolean }`
- `peopleOf(project, members): string[]`, the old lists turned into one. Returns `project.people` if present.
- `lostAccess(before, after): { rules: string[], projects: string[] }`, where both are `{rules: string[], projects: string[]}` and only `allProjects` and the `see` group plus `chat` and `history` count as rules.

- [ ] **Step 1: Write the failing tests**

```js
const role = (id) => STARTING_ROLES.find((r) => r.id === id)
const can = (member, rules, projects = [{ id: 'p', people: ['me'] }, { id: 'q', people: [] }]) =>
  makeCan({ id: 'me', ...member }, rules ? [{ id: 'r', rules }] : [], projects)

test('starting values', () => {
  expect(RULES).toHaveLength(15)
  expect(Object.keys(role('supervisor').rules).sort()).toEqual(['chat', 'comment', 'seeComments', 'seeContractors', 'tick'])
  expect(Object.keys(role('manager').rules).sort()).toEqual(
    ['assign', 'chat', 'comment', 'contractorList', 'dates', 'details', 'seeComments', 'seeContractors', 'tick', 'weights', 'works'])
  expect(role('projectManager').rules).toEqual(role('manager').rules)
})
test('a rule works only on assigned projects, unless the role covers all', () => {
  expect(can({ role: 'r' }, { tick: true }).may('tick', 'p')).toBe(true)
  expect(can({ role: 'r' }, { tick: true }).may('tick', 'q')).toBe(false)
  expect(can({ role: 'r' }, { tick: true, allProjects: true }).may('tick', 'q')).toBe(true)
})
test('an admin may do everything, whatever the admin role says', () => {
  expect(can({ role: 'admin' }, null).may('deleteProjects', 'q')).toBe(true)
})
test('a missing role, an unknown rule and a project without people mean no', () => {
  expect(can({ role: 'gone' }, { chat: true }).may('chat')).toBe(false)
  expect(can({ role: 'r' }, { chat: 'yes' }).may('chat')).toBe(false)
  expect(can({ role: 'r' }, { tick: true }, [{ id: 'p' }]).may('tick', 'p')).toBe(false)
})
test('a rule does nothing without the one it needs', () => {
  expect(can({ role: 'r' }, { comment: true }).may('comment', 'p')).toBe(false)
})
test('switching follows the needs', () => {
  expect(setRule({}, 'assign', true)).toEqual({ assign: true, seeContractors: true })
  expect(setRule({ seeContractors: true, assign: true, contractorList: true, tick: true }, 'seeContractors', false)).toMatchObject({ seeContractors: false, assign: false, contractorList: false, tick: true })
})
test('old lists become one, only for people who still have that role', () => {
  const members = [{ id: 'a', role: 'manager' }, { id: 'b', role: 'supervisor' }, { id: 'c', role: 'supervisor' }]
  expect(peopleOf({ managers: ['a', 'c'], supervisors: ['b'] }, members)).toEqual(['a', 'b'])
  expect(peopleOf({ people: ['x'], managers: ['a'] }, members)).toEqual(['x'])
  expect(peopleOf({}, members)).toEqual([])
})
test('only lost sight counts as lost', () => {
  expect(lostAccess({ rules: ['seeComments', 'chat'], projects: ['p', 'q'] }, { rules: ['chat', 'history'], projects: ['q'] })).toEqual({ rules: ['seeComments'], projects: ['p'] })
})
```

- [ ] **Step 2:** Run `npx vitest run tests/access.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `src/logic/access.js`. A rule is on only when its value is exactly `true`. `history` has the note "Shows names of projects and contractors, and parts of comments".
- [ ] **Step 4:** Run it again. Expected: PASS.
- [ ] **Step 5:** Commit `add the list of access rules`.

---

### Task 2: The database enforces the rules

**Files:** Modify `firestore.rules`, `src/data/actions.js` (`createProject`), `tests/rules/env.js`, `tests/rules/rules.test.js`, `tests/rules/actions.test.js`. Create `tests/rules/access.test.js`.

**Interfaces:**
- Consumes: `STARTING_ROLES`, `RULES`.
- Produces: `projects/{p}` has `people` and `createdBy`. `makeActions` takes `member: {id, name, role}`. `createProject` writes `createdBy: member.id` and `people: []` for an admin, `[member.id]` for anyone else. `tests/rules/env.js` exports `setRole(env, roleId, rules)`.

- [ ] **Step 1: Change the seed.** Write `STARTING_ROLES` into `roles`. `p1` gets `people: [manager, supervisor, off]` and `createdBy: admin` instead of the two old lists. Add `p2`, the same content with `people: []`.
- [ ] **Step 2: Write the failing tests** in `tests/rules/access.test.js`. For every rule except `allProjects`, a row `{ key, also?, act(db, p) }`, where `also` holds the needed rule. `act` does one real thing that the rule covers: list contractors, comments, chat or log; tick; add a comment; add a work, rename a step, delete a work; set `contractorIds`; add a contractor; set a deadline with `postponed`; set a weight; rename the project, change a photo, change a unit's `pm`; create a project; delete a comment by someone else and then the project.

```js
describe.each(ROWS)('$key', ({ key, also = {}, act }) => {
  const all = Object.fromEntries(RULES.map((r) => [r.key, true]))
  test('on', async () => { await setRole(env, 'manager', { ...also, [key]: true }); await assertSucceeds(act(as('manager'), 'p1')) })
  test('off, with every other rule on', async () => { await setRole(env, 'manager', { ...all, [key]: false }); await assertFails(act(as('manager'), 'p1')) })
})
describe.each(ROWS.filter((r) => RULES.find((x) => x.key === r.key).project))('$key on a project', ({ key, also = {}, act }) => {
  test('not assigned: refused', async () => { await setRole(env, 'manager', { ...also, [key]: true }); await assertFails(act(as('manager'), 'p2')) })
  test('role covers all projects: allowed', async () => { await setRole(env, 'manager', { ...also, [key]: true, allProjects: true }); await assertSucceeds(act(as('manager'), 'p2')) })
})
```

  And these single tests:
  - `seeing projects`: without `allProjects`, `getDocs(collection('projects'))` fails, the query `where('people','array-contains', email)` succeeds and returns only `p1`, `getDoc('projects/p2')` fails, and `getDoc('projects/none')` succeeds as missing. The same holds for every part of `p2`.
  - `one rule cannot do another's job`: with only `tick`, changing `done` and `deadline` together fails. With only `works`, setting `done: true`, or creating a work that has a contractor, a date or `done: true`, fails. With only `weights`, renaming a trade fails. With only `details`, changing `people` or `createdBy` fails. A new trade with weight 5 fails for a role with `works`.
  - `nobody raises their own access`: a manager with all 15 rules cannot write any `roles` or `members` document, or add themselves to `p2`.
  - `the admin role is fixed`: an admin cannot update or delete `roles/admin`, and can create, update and delete any other role.
  - `a role that does not exist`: a member with role `gone` is refused every read except their own member entry, `roles`, and their own log entries.
  - `a new project needs its creator's name`: with `addProjects`, creation with another person in `createdBy`, or with any other `people` than themselves, fails.
- [ ] **Step 3:** Run `npm run test:rules`. Expected: FAIL in the new file.
- [ ] **Step 4: Implement the rules** per the table in section 7. Helpers the table does not determine:

```
function has(k) { return active() && (me().role == 'admin' || get(/databases/$(db)/documents/roles/$(me().role)).data.rules.get(k, false) == true); }
function inPeople(d) { return email() in d.get('people', []); }
function onProject(p) { return admin() || has('allProjects') || (active() && inPeople(project(p))); }
// the project may be part of the same write
function creating(p) {
  let d = getAfter(/databases/$(db)/documents/projects/$(p)).data;
  return has('addProjects') && d.createdBy == email() && inPeople(d);
}
function onlyChanges(fields) { return changed().hasOnly(fields.concat(['updatedBy', 'updatedAt'])) && request.resource.data.updatedBy == email(); }
```

  `projects` list and get use `resource.data` directly, not `project(p)`, so that the query can be proven. `get` also allows `active() && resource == null`. Keep the present `asMyself()`, `mine()`, `members` and `log` create rules.
- [ ] **Step 5: Update the older tests** to the new seed. `otherManager` no longer reads `p1`. Replace the two tests on `managers` and `supervisors` with one on `people`. In `actions.test.js`, pass `role` in `member`, and load `projects` with the array-contains query for people who are not admins.
- [ ] **Step 6: Add to `actions.test.js`:** a manager with `addProjects` creates a project with 100 units and 5 works, more than one 450-item write, and every item is saved. A manager with `dates` clears dates on 400 works in one write. A manager with `deleteProjects` and `seeComments` removes `p1` with everything in it.
- [ ] **Step 7:** Run `npm run test:rules && npm test`. Expected: PASS. If the 450-item write exceeds the lookup limit, lower `CHUNK` in `actions.js` until it passes and note the measured limit beside it.
- [ ] **Step 8:** Commit `enforce role rules in the database`.

---

### Task 3: Setup, role actions and backups

**Files:** Create `src/data/setupAccess.js`. Modify `src/data/actions.js`, `src/data/backupIo.js`, `src/logic/backup.js`. Test `tests/rules/setup.test.js`, `tests/rules/actions.test.js`, `tests/rules/backup.test.js`, `tests/backup.test.js`.

**Interfaces, produces:**
- `setupAccess(db, member): Promise<boolean>`. Reads from the server; resolves true when it did the work, false when `roles/admin` already existed, also when another admin won the race.
- Actions, all returning a promise and using `whileOnline`: `addRole(name): Promise<id>`, `renameRole(role, name)`, `saveRules(role, changes)` with `changes: {key: boolean}`, `removeRole(role)`.
- Action `setPeople(project, people)`, sent like other changes.

- [ ] **Step 1: Write the failing emulator tests**
  - `setup converts once`: seed a database in the old format (no `roles`, `managers`, `supervisors`). `setupAccess` returns true; the roles equal `STARTING_ROLES`; `p1.people` equals the result of `peopleOf`; `managers` and `supervisors` are gone; one log entry is added. A second call returns false and changes nothing, also after `supervisor` was removed.
  - `saving a role writes only what changed`: load a role, have another admin switch `chat` off, then `saveRules(role, { tick: false })`. Both are off.
  - `history says what changed`: the text is `Manager: switched off Set and reset dates, switched on Delete projects`.
  - `role names`: `addRole('manager ')` and `addRole('ADMIN')` reject with `This name is already used`, an empty name with `Type a name first`. A new role has `rules: {}` and the next `order`.
  - `a role in use stays`: `removeRole` rejects with `Still used by Super, Super2`, switched-off people included. It reads members from the server. After moving them it succeeds.
  - `backup and restore`: the export holds `roles`. Restoring skips `roles/admin`, brings back a removed role, and gives a project from an old file its `people`, using the members in that file, without `managers` or `supervisors`.
- [ ] **Step 2: Write the failing unit tests** in `tests/backup.test.js`: a file with `roles` is accepted; a role whose `rules` is a list, or holds anything but true or false, is refused; a project with neither `people` nor the old lists is refused; a member with any text as `role` is accepted.
- [ ] **Step 3:** Run `npm run test:rules && npm test`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement.** `saveRules` updates the field paths `rules.<key>`. `setupAccess` is one `writeBatch`, with `deleteField()` for the old lists. In `logic/backup.js`, keep `VERSION` 1, add `roles` to `PATH` and `FIELDS`, and convert old projects after the check, before anything is written.
- [ ] **Step 5:** Run both again. Expected: PASS.
- [ ] **Step 6:** Commit `add first-time setup, role actions and roles in backups`.

---

### Task 4: Live data follows access

**Files:** Create `src/data/useAccess.js`. Modify `src/data/DataProvider.jsx`, `src/data/session.jsx`, `src/App.jsx`, `tests/helpers.jsx`. Test `tests/access.test.jsx`, `tests/offline.md`.

**Interfaces, produces:**
- `useData()` gains `roles` and replaces `can` with the result of `makeCan`: only `can.admin`, `can.may(key, projectId?)`, `can.onProject(projectId)`. `can.edit`, `can.tick`, `can.comment` and `can.contractors` are gone.
- `useSession()` gains `refresh(): Promise<void>`: waits up to 5 seconds for waiting changes, clears the stored copy, reloads. It does not sign out and keeps `np_outbox`, so a change that did not get through is reported after the reload by the existing outbox check.
- `makeData({ role, rules })` in `tests/helpers.jsx` builds `can` with `makeCan` from `STARTING_ROLES`, with `rules` merged on top, and lists `me@example.com` in the project's `people`, unless `role` is `'none'`.

- [ ] **Step 1: Change `makeData`** and give `DataProvider` temporary aliases for the four old names, so existing screens still work. Task 5 removes them.
- [ ] **Step 2: Write the failing tests** in `tests/access.test.jsx`, with `firebase/firestore` mocked so that each listener can be answered by the test:
  - Without `allProjects`, projects are asked for with `array-contains`; with it, or as admin, without.
  - Without `seeContractors`, contractors are never asked for, and the app still opens.
  - A project whose lists are refused is asked again after 2 seconds while it is still listed, and then opens.
  - A role that is missing on the server shows `Your role was removed. Ask an admin to give you a new one.` with a Sign out button.
  - For an admin, when `roles/admin` is missing on the server, `setupAccess` runs once, and the app opens afterwards. If it fails: `Could not prepare roles. Check the connection and try again.` with a Try again button.
  - For someone else in that state: `The app is being updated. Try again in a few minutes.`
  - Losing `seeComments`, or an assigned project that the server now refuses, calls `refresh` once. A project that was deleted, and a rule that was switched on, do not.
  - Losing access while the app was closed calls `refresh` at the next start online.
- [ ] **Step 3:** Run `npx vitest run tests/access.test.jsx`. Expected: FAIL.
- [ ] **Step 4: Implement.** `useAccess` keeps the last known `{rules, projects}` in `localStorage` under `np_access`, compares only against answers that came from the server, and stores the new value before calling `refresh`. To tell a deleted project from a lost one, it asks the server for that project: missing means deleted, refused means lost. Signing out removes `np_access`. `useServer` listens to the person's own member entry, because listing all projects may now be refused. Put the access in the `useLive` keys, so lists restart when it changes.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6: Check in two browsers** with `npm run dev:local`, admin and manager. Add the results to `tests/offline.md`:
  - Switch off `seeComments` in the emulator data: the manager's browser reloads by itself, and no comment is left in its IndexedDB.
  - Manager offline, tick a work; switch off `tick`; manager online: "Not saved: marked done…".
- [ ] **Step 7:** Commit `load only what the role may see`.

---

### Task 5: Every screen follows the rules

**Files:** Modify `src/ui/NavBar.jsx`, `src/ui/fields.jsx` (`ContractorInput`), `src/screens/{Home,Project,PlanView,ContractorView,WeekView}.jsx`, `src/popups/{Menu,Unit,Work,EditWorks,Team,Comments,Chat,DeleteProject}.jsx`, `src/data/DataProvider.jsx` (remove the aliases). Test `tests/access.test.jsx` and the existing screen tests.

**Interfaces, consumes:** `can.may`, `can.admin`, `makeData({ role, rules })`.

| Rule | What it controls |
|---|---|
| `seeContractors` | By contractor tab, its address, Color by, names on the plan, on works and in This week; a trade in progress reads `active` on the plan, and "Assign contractor" is not shown |
| `seeComments` | Notes button, comment counts, Comments section |
| `comment` | comment and note boxes |
| `chat` | Chat button |
| `history` | History button |
| `tick` | ticks on works and steps |
| `works` | Edit works, step boxes in a work |
| `assign` | contractor field. Otherwise the names as text, if `seeContractors` |
| `contractorList` | rename in By contractor; new names in the contractor field |
| `dates` | date fields, Clear, Reset in the unit, This week and Project menu. Otherwise the dates as text |
| `weights` | Weights button, menu item, weight field |
| `details` | Project settings, photo buttons, editing Team |
| `addProjects` | + Add project on Home and in App |
| `deleteProjects` | Delete project |

- [ ] **Step 1: Write the failing tests.** For each row, one `test` renders the owning screen twice, with the rule on and off (`makeData({ role: 'manager', rules: { [key]: false } })`), and checks that the named control is there and then absent. Also:
  - Without `contractorList`, typing a new name shows `Ask an admin to add this contractor` and calls neither action; an existing name still works.
  - The App button shows for anyone with `history` or `addProjects`, holding only those items. People, backup and restore stay with admins.
  - Opening `#/p/contractors` without `seeContractors` shows the plan.
  - Home without projects says `You are not on a project yet. Ask an admin.` for someone without `allProjects` and `addProjects`.
  - A role with no rules opens a unit and works without a crash.
- [ ] **Step 2:** Run `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement**, then remove the aliases. `grep -rnE "can\.(edit|tick|comment|contractors)\b" src` must print nothing.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `show only what the role allows`.

---

### Task 6: Roles and access screen, People, project people

**Files:** Create `src/popups/Access.jsx`. Modify `src/popups/{index.js,Menu,People,ProjectSettings}.jsx`, `src/theme.css`. Test `tests/accesspopup.test.jsx`, `tests/people.test.jsx`.

**Interfaces:**
- Consumes: `RULES`, `setRule`, `roles`, `useMembers`, `addRole`, `renameRole`, `saveRules`, `removeRole`, `setPeople`.
- Produces: popup name `access`, opened from App as **Roles and access**, admins only.

- [ ] **Step 1: Write the failing tests** for the popup, matching the sketch in section 4:
  - Shows every role as a button, the three groups Where, See and Do, and 15 switches (`role="switch"`) with the texts of section 3.
  - Admin: every switch is on and disabled; there is no Rename or Remove.
  - Switching off `Contractor names` also switches off `Assign contractors to works` and `Add and rename contractors`, shows `3 changes not saved`, and calls nothing. **Save changes** calls `saveRules(role, { seeContractors: false, assign: false, contractorList: false })`. **Undo** puts them back.
  - With unsaved changes, Close and choosing another role open `Leave without saving?` with **Keep editing** and **Leave**.
  - If saving fails because of the connection: `Not saved. Check the connection and try again.`, and the switches stay as chosen.
  - **+ Add role** asks for a name, then selects the new role with everything off.
  - **Remove** needs two taps; a role in use shows `Still used by …`.
  - The `history` switch shows its note. The last line reads `People, backups and this list are for admins only.`
- [ ] **Step 2: Write the failing tests** for People and Project settings:
  - The role menus list the roles in `roles`, by their names. The button reads `Make Mia Project manager`.
  - Someone whose role is missing shows `No role`.
  - Project settings has one list, `Who works on this project`, with active people who are not admins and the name of their role. Ticking calls `setPeople(project, [...])`.
  - Someone whose role has `allProjects` is ticked and locked, with `sees every project`.
- [ ] **Step 3:** Run `npm test`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement.** Follow the leave question in `ProjectEditor.jsx`. Switches are Bootstrap `form-switch` checkboxes in the app's colours, at least 44 px high. The save bar uses `.foot`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS. Then look at the popup with `npm run dev:local` at 1500 px and 375 px, light and dark.
- [ ] **Step 6:** Commit `add the roles and access screen`.

---

### Task 7: Documents, full check and going live

**Files:** Modify `scripts/dev-local.mjs`, `scripts/dev-people.json`, `scripts/import-old.mjs`, `tests/import.test.js`, `src/popups/Restore.jsx`, `docs/firebase-setup.md`, `README.md`.

- [ ] **Step 1:** `dev-local.mjs` writes `STARTING_ROLES` and `people` on Almond, and `dev-people.json` gains an invented Project manager. `import-old.mjs` writes `people: []` instead of the old lists. The restore text adds: `Roles in the file replace the current ones.`
- [ ] **Step 2:** In `docs/firebase-setup.md`, say that the first admin's first visit creates the roles, describe App → Roles and access, and add "Updating from a version without roles" with the steps in section 8.
- [ ] **Step 3:** Run `npm test && npm run test:rules && npm run build`. Expected: all pass.
- [ ] **Step 4: By hand** with `npm run dev:local`: sign in as each of the four roles and go through section 5. Then, as admin, add a role, give it only **See** rules, give it to the supervisor, and confirm in their browser.
- [ ] **Step 5: Try the move on old data:** start the emulators, restore `import-data/start.backup.json` in the old format with the old lists filled in, open the new app as admin, and confirm that assignments are kept.
- [ ] **Step 6:** Commit `document roles and access`.
- [ ] **Step 7: Going live. Stop and ask the owner first; this needs their yes and access to the Firebase account.**
  1. The admin downloads a backup from the live test site.
  2. Publish the rules: `npx firebase deploy --only firestore --project scas-d4644`, signed in with an account that may change that project.
  3. Push straight after: `git push test react-app`. Publishing takes about 2 minutes. Until then only admins can work.
  4. An admin opens the new version once. Check that the roles exist and that each project shows its people.
  5. A manager and a supervisor sign in and confirm what they see.

  If something is wrong after step 2 and before step 4, put the old `firestore.rules` back with the same command. After step 4, restore needs the new version, because the old lists are gone.
