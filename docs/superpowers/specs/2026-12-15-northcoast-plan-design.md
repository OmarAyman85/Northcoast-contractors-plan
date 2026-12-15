# SCAS Residential: design

Date: 2026-12-15. Status: approved by the owner on 2026-12-15.
Items marked **[call]** were chosen by Claude, not stated by the owner. Everything else was decided in conversation.

## 1. Why

SCAS Residential tracks contractors and progress on two sites (Almond and Sea Front). Today's page looks right, but it is a prototype: it connects to Firebase and never reads or writes there. Edits vanish on refresh, the "Synced" badge is not real, and chat cannot send.

The new app keeps that design and makes it real: one live, shared record the site team and office can trust.

## 2. Goals

- The original design, rebuilt in React and Bootstrap, working on phone, tablet and computer.
- Crowded details moved into popups.
- Data saved in Firebase, shared live, and editable without signal.
- Personal sign-in, with roles enforced by the database.
- A public test site first. The live page stays untouched until the owner approves.

## 3. Not included

- Express, Node server, MongoDB, or any paid plan.
- A table or matrix view. Rejected by the owner.
- Contractor logins, a full Arabic interface, notifications to a closed phone, a large photo archive, HTML snapshot export.
- Any redesign. **This fails if the owner opens it and it no longer looks like their app.**

## 4. Constraints

- **GitHub Pages serves static files only.** There is no server code anywhere, so every permission must be a Firestore rule.
- **Firebase free plan (Spark):** 50,000 reads, 20,000 writes and 20,000 deletes a day; 1 GiB stored; 1 MiB per document. Cloud Storage needs the paid plan, and the pricing page lists Cloud Functions only for it.
- **The repo is public.** Contractor names, people's emails and backup files never go into it. The old names and sign-in codes are already in its history, so the codes must not be reused.

## 5. Approaches considered

**Platform**

| | Trade-off | Result |
|---|---|---|
| Express + MongoDB | Full control, but a server to host and maintain, and live updates and offline editing to build | Not chosen |
| **React + Firebase** | Much less to build, live and offline included; tied to Google | **Chosen by the owner**, who is happy without a server if Firebase does the job |

**Interface**

| | Result |
|---|---|
| New side-panel, popup and table layouts | Rejected: the original is better |
| **Original design plus responsive layout and popups** | **Chosen** |

## 6. Screens

The visual reference is the approved "Enhanced" mockup: `.superpowers/brainstorm/721566-1797341850/content/enhanced.html`. It contains real names, so keep it out of the repo. Reuse its colours, fonts, spacing, motion and dark mode. Bootstrap components are restyled to match, never shown in their default look.

### Layout

| Width | Layout |
|---|---|
| Under 700 px | As the original: one column, units slide up from the bottom |
| 700–1079 px | One column using the full width, units open as a centred popup |
| 1080 px and up | Photos, buttons, title and tabs stay on the left; plan or cards on the right |

### Screen list

- **Sign in:** email and password, "Forgot password". See section 8.
- **Home:** logo, welcome, project cards with progress and late count. Admins see "Add project".
- **Project:** three photos; a button row with **Home, Chat and History only**; title and sync badge; ⋯ menu; project switch; tabs Plan, By contractor, This week.
- **Plan:** trade buttons, Color by Progress or Contractor, tappable units, legend, late marker.
- **By contractor:** search, cards, rename. Tapping a unit opens it on the plan.
- **This week:** problems, overdue, due within 3 days.
- **⋯ menu:** People, Add project, Project settings, Category weights, Reset all dates, Export deadlines to calendar, Download backup, Restore backup, Delete project, Sign out. Each person sees only what their role allows.

### Popups

- **Unit:** progress, warnings, works grouped as In progress, Not assigned yet, Done. Buttons: Team, Notes, Edit works, Reset dates.
- **Work:** steps, contractor, start, deadline, postponed count, comments. When a work has steps, each step has its own contractor, dates and tick.
- **Edit works:** its own popup to add, rename and remove works and steps.
- **Category weights:** opened from the ⋯ menu by admins and the project's managers. One row per category with its weight and resulting share.
- **Team, Notes, Chat, History, People, Add project.**

Popups close with ×, Escape, a tap outside, or the phone's Back button **[call]**. Focus moves into a popup and returns on close. Destructive actions keep the original "tap again to confirm".

## 7. Data (Firestore)

```
members/{email}              uid, name, role: admin|manager|supervisor, active
contractors/{id}             name
projects/{id}                name, description, unitWord,
                             managers[emails], supervisors[emails], planWidth, planHeight
  images/{plan|cover|photo1..3}   data (compressed JPEG), updatedAt
  units/{id}                 label, building, title, rect{x,y,w,h}, mock, pm[names], sup[names]
  trades/{id}                name, weight, order
  works/{id}                 unitId, tradeId, step, order, contractorIds[], done,
                             start, deadline, postponed, note, updatedBy, updatedAt
  comments/{id}              unitId, tradeId (null = unit note), by, name, text, at
log/{id}                     projectId, by, name, text, at
chat/{id}                    by, name, text, at
```

- **One `works` document per step.** A `trades` document is a work category, such as Plastering, shared by the whole project. Steps with the same unit and `tradeId` appear as one row, such as "Plastering, 1/3 steps". A work without steps is one document with an empty `step`. This gives every step its own contractor, and lets the rules limit supervisors to ticking.
- Adding the first step to a plain work turns the existing document into that step, keeping its contractor and dates **[call]**.
- `start` and `deadline` are `YYYY-MM-DD` text or null. `at` and `updatedAt` are server times.
- `pm` and `sup` on a unit are plain names, as today. They give no access rights.
- Member emails are stored in lowercase.
- Images are resized to at most 1000 px wide and compressed until under 900 KB. Indexing is turned off for `images.data`.

### Rules of behaviour

- **A category is done only when all its steps are done** (owner's rule). Its tick is worked out from the steps and never stored, so it cannot be wrong. Tapping the tick of an unfinished category opens its steps and says which are left. Reopening a step, or adding a new one, reopens the category. A category without steps is ticked directly.
- **Weights** (owner's rule): each category has a weight per project, used in every percentage. Any number from 0 up, starting at 1. Weights are relative and need not total 100; the screen shows each one's resulting share. 0 means it does not count **[call]**.
- **Unit progress** = sum of (category weight × share of its steps done) ÷ sum of the weights of the categories in that unit. Steps in a category count equally. An unfinished category adds its finished share (owner's choice): weight 5 with 2 of 3 steps done adds two thirds of 5.
- **Project progress** = average of its units' percentages, as today.
- Changing a weight updates all percentages at once and is written to History.
- **Late:** not done and deadline before today. **Due soon:** 0 to 3 days left.
- **Postponed** goes up by 1 when an existing deadline moves later. 3 or more is a "Problem".
- Clearing or resetting dates also clears the postponed count.
- Renaming a category renames it in the whole project **[call]**, so its weight stays with it.
- Contractors are one shared list. Renaming changes the name everywhere. Renaming to a name already used is refused **[call]**. There is no contractor delete **[call]**.

### Keeping within the free plan

- Data loads once, then only changes. Each project's plan and photos load when it is opened.
- Comments load only for the open unit. Chat and History load the latest 100 entries.
- Weighted progress needs every work, so Home loads the works of all projects and the project screen reuses them. With today's two projects a fresh start is roughly 400 reads, or about 120 fresh starts a day. Many more projects would need a stored summary or the paid plan.

## 8. People and access

| | Admin | Manager, own projects | Supervisor, own projects | Any active member |
|---|---|---|---|---|
| See projects, use chat | yes | yes | yes | yes |
| Tick works and steps | yes | yes | yes | no |
| Comment and add notes | yes | yes | yes | no |
| Edit works, contractors, dates, team, photos | yes | yes | no | no |
| Set category weights | yes | yes | no | no |
| Reset dates | yes | yes | no | no |
| Add or delete projects, manage people, backup and restore | yes | no | no | no |

- Only admins assign managers and supervisors to a project.
- People delete their own comments and messages. Admins delete any.
- History: admins see everyone's, others see their own, as today. It is one list for all projects, opened from Home or a project. Entries cannot be edited or deleted, and they stay after a project is deleted.
- Any manager can add or rename contractors, because the list is shared **[call]**.

**Accounts:** the admin types each person's name, email, password and role in People, and passes the email and password on. The email does not have to be real, and nothing needs confirming (owner's decision, 2026-12-15). Anyone can register an account with any email, so each `members` entry holds the ID of the one account the admin created, and the rules require that exact account **and** an active entry. A forgotten password is replaced by the admin. "Forgot password" by email works only for real addresses.

**First admin:** added by hand in the Firebase console during setup.

**Leaving the team:** an admin switches the person off. The rules then refuse them. Their device is cleared the next time the app opens online. An admin cannot switch off their own account, so one always remains.

**Limit:** the app writes the history entries. A member with technical skill could change data they are allowed to change without leaving one.

## 9. Offline and syncing

- Firestore's on-device storage is turned on, and a service worker keeps the app itself available without signal.
- The badge tells the truth: **Synced**, **Saving**, or **Offline, changes saved on this device**.
- Changes save field by field. If two people change the same field, the last one to sync wins.
- If the database refuses a change after reconnecting, the app restores the real value and says which change was not saved.
- Signing in needs a connection. After that the person stays signed in.
- Signing out clears the device's copy. If changes are still waiting, the app warns first.

## 10. Backup, restore and calendar

- **Download backup (admin):** one JSON file with every collection above, images included.
- **Restore (admin):** puts back everything in the file. Existing items are overwritten, missing ones are recreated, and items added since are left alone **[call]**. It asks for confirmation and never changes the admin's own access. Admin rules must allow writing comments, messages and history under their original authors for this.
- **Delete project** offers a backup first.
- **Calendar:** an `.ics` file of unfinished works with deadlines in the current project, one all-day event each. Later date changes do not update it.

## 11. Starting data

A one-time script reads the lists built into the old page and writes a file in the backup format. The admin loads it with Restore, so no extra tool or key is needed. The file stays out of the repo.

- Read the original lists, **before** the page's own merging step, which drops the second plastering contractor in 8 Almond entrances.
- **Almond:** the 9 listed works become Block works; Electric (First fix); Plumbing (First fix); Ceramic flooring; Bathroom walls; Plastering (First fix, Final ceiling, Final walls); Painting. Electric second and final fix and Plumbing final fix are added empty, because today's app shows them **[call]**. That is 12 steps per entrance, 192 in all, 45 done.
- **Sea Front:** the 7 original works per villa, 126 in all, none done. No steps added.
- Every category starts with weight 1.
- "Name & Name" becomes two contractors. Contractors differing only in capitals are joined.
- Made-up dates, comments, team names and ticks are left out.
- Plans and the two home-card pictures are imported.
- The script checks these totals itself. A team member then compares the result with the real lists before launch.

## 12. Build and release

**Tools [call]:** Vite, React, React-Bootstrap, the Firebase web SDK. Plain JavaScript. No separate state library.

**Where:** a fork under the owner's GitHub account, on a branch named `react-app`. The fork keeps the repo name, so the address path stays the same. GitHub Actions builds and publishes it to the fork's Pages. The fork's `github-pages` environment must allow that branch.

**Clean-up on the branch:** remove the unused Cloudflare files (`worker.js`, `wrangler.toml`, `github/workflows/`) and the old page. Keep the service worker at the same path, so any older installed copy is replaced.

**Firebase test project (owner does this, with written steps):** personal account, European location, email/password sign-in on, the fork's Pages address added to the allowed domains, rules and indexes published, first admin added.

**Going live:**
1. The owner approves the test site.
2. Create the company Firebase project and switch the settings.
3. Load the reviewed data with Restore. The admin gives everyone a new password in People, because accounts do not move between Firebase projects.
4. Open a pull request to the original repo. Khaled merges it and sets Pages to publish from GitHub Actions.

## 13. Checks

- **Rules:** automated tests against the Firebase emulator for every cell in the section 8 table, plus someone else registering a known email, switched-off member, and no `members` entry.
- **Logic:** tests for weighted progress, category done only when all steps are done, late, due soon, postponed, calendar file, and backup then restore giving the same data.
- **Import:** totals in section 11.
- **By hand:** phone, tablet and computer widths against the mockup in light and dark; a real Android phone and iPhone; offline edit, close, reopen, reconnect; two people editing at once.

## 14. Left to the builder

File structure, component names, exact rule and index code, message wording in the app's existing tone, and order of work.
