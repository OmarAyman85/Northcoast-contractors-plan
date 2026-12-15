# IR Ticks and Invoices Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two inspection ticks on the electric first fix, and an Invoices section with a code, a name and a status per invoice, in every project.

**Architecture:** IR ticks are two optional fields on a work. Invoices are a new part of a project, guarded by two new rules in the existing list, so Roles and access shows them without further work.

**Tech Stack:** As it is. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-ir-and-invoices-design.md`

## Global Constraints

- Branch `react-app`. Push only to `test`. The repo is public: no real names, emails or backups.
- Keep the original look. Reuse `AddRow`, `SavedInput`, `ConfirmButton`, `Tick`, `.seg`, `.chip`, `.pc`, `.prow`. No table view.
- Plain words. A missing rule, field or role means no.
- Deleting a project writes in chunks, so `PARTS` must hold `invoices` everywhere it is used.

## Review Focus

1. **The new app on a device with a role saved before the new rules existed.** Missing means off; nothing crashes. Task 2.
2. **An older backup, without invoices or IR fields.** It restores. Tasks 1 and 2.
3. **Two people adding the same code at once, or offline.** Both are kept; nobody's entry is lost. Task 2.
4. **"First fix" in plumbing, or an electric work without steps.** No IR ticks. Task 1.
5. **Losing the Invoices rule while the page is open.** The page goes back to Home and the stored invoices are cleared. Task 3.

### Task 1: IR ticks

**Files:** `src/logic/progress.js` (`hasIr(tradeName, step)`), `src/data/actions.js` (`setIr(p, work, key, value)`), `src/popups/Work.jsx`, `firestore.rules`, `src/logic/backup.js`, tests beside each.

- [ ] Tests first: `hasIr` for Electric, Electrical, "electric first fix" spelled in capitals, plumbing, no step. `setIr(p, w, 'irApproved', true)` writes both fields; `('irSubmitted', false)` clears both. Rules: needs `tick`, refuses a date in the same change, refuses a value that is not yes or no. Screen: the ticks, and text without `tick`. Backup: refuses `irSubmitted: 'yes'`, accepts a work without the field.
- [ ] Run, see them fail. Implement. Run `npm test` and `npm run test:rules`. Commit `add the ir ticks to the electric first fix`.

### Task 2: Invoices in the database

**Files:** `src/logic/access.js`, `firestore.rules`, `src/data/actions.js`, `src/data/DataProvider.jsx`, `src/logic/backup.js`, tests beside each.

**Produces:** rules `seeInvoices` (see, inside a project) and `invoices` (do, needs `seeInvoices`); `actions.addInvoice(p, {code, name})`, `saveInvoice(p, invoice, fields)`, `removeInvoice(p, invoice)`; `useInvoices(projectId)`; `STATUSES = [['finished','Finished'], ['submitted','Submitted'], ['approved','Approved']]` in `src/logic/invoices.js`.

- [ ] Tests first: rows for both rules in `tests/rules/access.test.js`; wrong status, empty or long code, extra field, and signing as someone else are refused; starting roles have neither rule; the name checks; delete and backup include invoices.
- [ ] Run, see them fail. Implement. Run both suites. Commit `store invoices`.

### Task 3: Invoices on screen

**Files:** Create `src/screens/Invoices.jsx`. Modify `src/screens/Home.jsx`, `src/App.jsx`, `src/ui/NavBar.jsx`, `src/theme.css`. Test `tests/invoices.test.jsx`.

- [ ] Tests first: Home headings and cards with the rule on and off; adding; an empty or repeated code; moving between statuses; correcting; removing with two taps; read-only without `invoices`; address `#/p/invoices` without the rule shows the project's plan; Back goes Home.
- [ ] Run, see them fail. Implement. Run `npm test`. Look at 1500 px and 393 px, light and dark. Commit `add the invoices section`.

### Task 4: Everything together

- [ ] `npm test && npm run test:rules && npm run build`.
- [ ] By hand with `npm run dev:local`: an admin enters invoices, a manager sees none, gets the rule, sees them, loses it again.
- [ ] Publish with Roles and access, in the order in `docs/firebase-setup.md`.
