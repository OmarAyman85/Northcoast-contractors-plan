# Roles and access: design

Status: waiting for the owner's approval. Points marked **[call]** are the designer's choices, not the owner's.

## 1. Intent

The app holds sensitive data: contractors, dates, comments, people. Today what each role can see and do is fixed in the code and in the database rules. The admin should decide this from inside the app, for every part of it, and change it as the team changes, without a developer.

**What the owner asked for**
- All rules listed in the application. The admin attaches them to roles.
- The admin can add, rename and remove roles.
- Project manager is added to the existing roles.
- One shared list of rules per role.

**Goals**
- Every screen and action that is not admin-only follows a rule.
- The database enforces each rule. Hiding a button is never the only protection.
- Switching a rule off applies to everyone with that role.

**Not included**
- Exceptions for one person. Give that person their own role.
- A different role per project. A person has one role everywhere.
- Hiding dates on their own. They are stored inside each work.

**It has failed if** the admin can be locked out, someone can raise their own access, or data hidden on the screen can still be read from the database.

## 2. Approaches considered

| | Trade-off |
|---|---|
| **One shared list per role (chosen by the owner)** | A change applies at once to everyone with the role. Costs one more database lookup per request. |
| A copy of the rules on each person | Allows exceptions. Every change must be copied to each person, and a copy that stops halfway leaves access in place. |
| Hiding things on the screen only | Ruled out. The data itself would stay open. |

## 3. The rules

PM = Project manager. "Needs" means the rule does nothing without the other one.

| Key | Shown as | PM | Manager | Supervisor | Needs |
|---|---|---|---|---|---|
| **Where** | | | | | |
| `allProjects` | Every project, not only assigned ones | – | – | – | |
| **See** | | | | | |
| `seeContractors` | Contractor names | ✓ | ✓ | ✓ | |
| `seeComments` | Comments and notes | ✓ | ✓ | ✓ | |
| `chat` | Team chat, read and write | ✓ | ✓ | ✓ | |
| `history` | Everyone's History | – | – | – | |
| **Do** | | | | | |
| `tick` | Tick works and steps | ✓ | ✓ | ✓ | |
| `comment` | Write comments and notes | ✓ | ✓ | ✓ | `seeComments` |
| `works` | Add, rename and remove works and steps | ✓ | ✓ | – | |
| `assign` | Assign contractors to works | ✓ | ✓ | – | `seeContractors` |
| `contractorList` | Add and rename contractors | ✓ | ✓ | – | `seeContractors` |
| `dates` | Set and reset dates | ✓ | ✓ | – | |
| `weights` | Set weights | ✓ | ✓ | – | |
| `details` | Edit project details, team names and photos | ✓ | ✓ | – | |
| `addProjects` | Add projects | – | – | – | |
| `deleteProjects` | Delete projects | – | – | – | `seeComments` |

**One change from today.** Now, everyone sees every project and works only in assigned ones. `allProjects` covers both seeing and doing, and starts **off**, so managers and supervisors will stop seeing projects they are not assigned to **[call]**. This is the safer start for sensitive data. The admin can switch it on for a role, which also lets that role work in every project.

**Always admin-only, shown as a note and not as switches:** People, Roles and access, choosing who is on a project, backup and restore. Each of these could be used to gain full access or take all the data.

**Admin** has every rule, shown locked. It cannot be renamed, changed or removed. An admin cannot change their own role, as today, so one admin always remains.

**Project manager** starts as a copy of Manager. **A new role** starts with everything off.

**History shows more than other rules.** Its entries name projects, contractors and parts of comments. The screen says so beside the switch.

People can always delete their own comments and messages while they can see them. Only admins delete other people's.

## 4. What the admin sees

A new item, **Roles and access**, in the App list.

```
Roles and access                                  x
[Admin (locked)] [Project manager] [Manager] [Supervisor] [+ Add role]

Manager · 3 people                 Rename   Remove
WHERE
  Every project, not only assigned ones      ( off )
SEE
  Contractor names                           ( on  )
  ...
DO
  Tick works and steps                       ( on  )
  ...
People, backups and this list are for admins only.

2 changes not saved          [Undo]  [Save changes]
```

- **Switches wait for Save [call].** Elsewhere the app saves by itself, but one stray tap here could expose data. Closing with unsaved changes, or choosing another role, asks first.
- Turning on a rule turns on the one it needs. Turning a rule off turns off those that need it. The screen marks both as changed.
- **Add role** asks for a name. Names are unique, ignoring capitals.
- **Remove** is refused while anyone has the role, including people who are switched off, and names them. Otherwise it needs a second tap.
- Adding, saving, renaming and removing need a connection **[call]**, so the admin knows the change has really applied.
- Every change goes to History, for example "Manager: switched off Set weights".

**People** lists the admin's roles in its role menus, and still asks before changing someone's role. A person whose role no longer exists shows "No role" and has no access until given one.

**Project settings** has one list, "Who works on this project", instead of separate managers and supervisors. It shows active people who are not admins, each with their role. People whose role covers every project are shown as ticked and locked.

## 5. What everyone else sees

Anything a role lacks is not shown: no greyed-out buttons.

| Without | The app does this |
|---|---|
| `allProjects` | Home lists assigned projects only. With none: "You are not on a project yet. Ask an admin." |
| `seeContractors` | No By contractor tab, no Color by Contractor, no names on works, on the plan or in This week |
| `seeComments` | No comment lists, counts or Notes button |
| `chat` | No Chat button |
| `history` | No History button |
| `contractorList` but with `assign` | Can pick existing contractors. Typing a new name says "Ask an admin to add this contractor" |
| every editing rule | The unit popup reads as it does for a person without rights today |

**When access changes while the app is open,** it updates by itself. If the person lost something they could see, the app also clears the copy stored on the device and reloads, without signing them out. It sends waiting changes first and reports any that were refused.

**Limit:** a device without internet keeps showing what it already had until it reconnects. The database cannot reach it sooner.

## 6. Data

```
roles/{id}         name, order, rules: { tick: true, ... }
members/{email}    role: a role's id                     (unchanged field)
projects/{id}      people: [emails], createdBy            replaces managers, supervisors
```

- First role ids: `admin`, `projectManager`, `manager`, `supervisor`. The last two match what people already have. Renaming a role changes only its name.
- A missing rule counts as off, so a rule added in a later version starts off everywhere except Admin.
- `roles/admin` exists as the first entry and as proof that setup has run. The rights of an admin come from the id `admin`, never from this document.
- The list of rules, with texts, groups, needs and starting values, lives in one file in `src/logic`, used by the screens, setup and tests.

## 7. Database rules

A helper reads the person's role and returns whether a rule is on. A missing person, role or rule means no. `onProject(p)` is true for an admin, for `allProjects`, or when the person is in the project's `people`. Each request looks up at most the person, their role and the project.

| Collection | Read | Write |
|---|---|---|
| `roles` | any active person | admin; `roles/admin` can be created once and never changed or deleted |
| `members` | as today | as today |
| `contractors` | `seeContractors` | `contractorList` |
| `projects` | `onProject` | create `addProjects`, with themselves as `createdBy` and the only entry in `people`; update `details`, never `people` or `createdBy`; delete `deleteProjects`. Admins have no such limits |
| `images`, `units` | `onProject` | update `details`; images also create |
| `trades` | `onProject` | weight `weights`; name and new entries `works`, and new entries have weight 1 |
| `works` | `onProject` | see below |
| `comments` | `onProject` and `seeComments` | create `comment`, as yourself; delete own |
| `chat` | `chat` | create `chat`, as yourself; delete own |
| `log` | `history`, or your own entries | create as yourself, as today |

Everything inside a project also needs `onProject`.

**Works** are limited by field, so one rule cannot be used to do another's job:
- `tick`: only `done`
- `assign`: only `contractorIds`
- `dates`: only `start`, `deadline`, `postponed`
- `works`: `step` and `order`, and `done` only to false. It creates works that are empty: not done, no contractors, no dates. It deletes works.
- Every update also carries who made it and when, checked as it is for supervisors today.

**Adding a project** writes its plan, units, works and categories together with the project. The person named in `createdBy` may create these while having `addProjects`. The check must see the project in the same write (`getAfter`).

**Deleting a project** also deletes everything in it, so `deleteProjects` allows deleting each part, other people's comments included.

**Your own History entries stay readable by you** even without `history`. The app needs this to tell whether a change made offline was saved.

## 8. Moving the existing data

The new rules must be published once in the Firebase account. Then:

1. Publish the new database rules, then the new app straight after. Between the two, people who are not admins cannot use the app. Choose a quiet moment.
2. The first time an admin opens the new app online and `roles/admin` does not exist, it creates the four roles and fills each project's `people` from the old lists, all in one write. It takes a manager or supervisor only if that is still their role. It then removes the old lists.
3. Because step 2 is one write guarded by `roles/admin`, it happens fully or not at all, and never again, even if the admin later removes the other roles.

Download a backup before step 1.

**Backups** include `roles`. Older files still restore: `people` is filled from their old lists, and the roles in the app stay. Restoring never touches `roles/admin`. The restore text says that roles in the file replace the current ones.

## 9. Checks

- **Database:** every rule on and off against every action it covers, on an assigned and an unassigned project. Also: writing a field that belongs to another rule; raising your own role; changing `roles`; a role that does not exist; creating and deleting a project without being admin.
- **Screens:** each row in section 5. Needs, unsaved changes, and refusing to remove a role in use.
- **Moving data:** runs once, does nothing the second time, keeps today's assignments. An old backup restores.
- **By hand:** two browsers, admin and manager. Switch off Contractor names and Comments, and confirm they disappear in the other browser, and that its stored copy is gone.

**To prove early:** that open screens stop receiving data when a rule is switched off, and that a 450-item write stays within the database's limit on lookups. The app must restart its own live lists when access changes, and not rely on the database ending them.

## 10. Left to the builder

File layout, names of helpers, the look of the switches within the existing style, and the wording of small messages.
