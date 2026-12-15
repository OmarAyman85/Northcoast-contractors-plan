# Deadlines in Google Calendar

Items marked **[call]** are the builder's choices, for the owner to check.

## 1. Why

People should not miss a deadline because they did not open the app. Each deadline appears by itself in the Google Calendar of the people it concerns, and follows every change. The admin only adds a Gmail address.

## 2. Goals and limits

**Goals**
- A contractor sees the deadlines of their own works, across all projects. They need no account in the app.
- The team on a project sees every deadline in that project.
- A change in the app reaches the calendars within about 15 minutes.
- It costs nothing and needs no card.

**Not included**
- Changing a date in Google Calendar does not change the app.
- Start dates, and reminders chosen in the app. Each person sets reminders in their own calendar.
- Calendars other than Google's. The existing "Add deadlines to my calendar" button stays for those.

**It fails if** a person sees another contractor's works, or a name their role may not see, or if old dates stay in a calendar.

## 3. Approaches

| | For | Against |
|---|---|---|
| **Script in a Google account (chosen by the owner)** | Free, works while the app is closed, needs no secret key | Depends on one Google account and its daily limits |
| Timed job on GitHub | Free | Needs a secret key, can run late, stops after 60 quiet days |
| Private link per person | Simplest to run | Reported delays of 3 to 24 hours; each person adds it by hand; the link can leak |
| Firebase paid plan | Almost immediate | Needs a card |

## 4. What the admin sees

- **People:** each person has an optional field, *Gmail for the calendar*. It is separate from the sign-in email, which may be invented.
- **By contractor:** next to a contractor's name, admins can add the same field.
- Clearing the field stops sharing. A wrong address is refused with "Check the Gmail address."
- Only admins can see or change these addresses. They are in backups, which only admins can make.

## 5. What people receive

| Who | Calendar | Contains |
|---|---|---|
| Contractor with a Gmail | `SCAS – <contractor name>` | Their unfinished works that have a deadline, in every project |
| Person ticked on a project, with a Gmail | `SCAS – <project name>` | All unfinished works in the project that have a deadline |
| Admin with a Gmail | Every project's `SCAS – <project name>` | The same, for every project (owner, 2026-12-16) |

- Each deadline is an all-day event: work and step, unit, and project. Example: `Painting · Villa V101 · Sea Front`.
- People can read these calendars but not change them.
- The project calendar never shows contractor names **[call]**. One calendar is shared by people with different roles, and some roles may not see names.
- Someone else whose role covers every project gets only the projects they are ticked on **[call]**. Otherwise they would receive every calendar.

| When this happens | The calendar |
|---|---|
| The deadline changes | The event moves |
| The work is done, removed, or its date is cleared | The event goes |
| A work is reopened | The event comes back |
| Another contractor is assigned | It leaves the first calendar and appears in the second |
| A person is taken off the project, switched off, or loses their Gmail | The calendar is no longer shared with them |
| The project is deleted | Its calendar is deleted |

## 6. How it works

1. Gmail addresses are stored in their own place in the database, readable and writable by admins only. They cannot be stored with the contractor, because everyone who may see contractor names could then read them.
2. A Google Apps Script runs every 15 minutes in the Google account that owns the Firebase project. It reads the database as that account, so no key is stored anywhere.
3. It first reads the newest History entry. If nothing changed since the last run, it stops **[call]**. This keeps it far below the free limit of 50,000 reads a day. Once a night it checks everything.
4. Otherwise it reads the works that have a deadline, compares them with the events it made, and writes only the differences.
5. It changes only calendars it created. It never reads or touches the account's other calendars.
6. If a run stops halfway, the next run finishes the job. A failed read never counts as "no deadlines", so it cannot empty a calendar.

The script's code is kept in this repo, without any address or name in it.

## 7. Prove first

Before building the screens, a small test with one Gmail address must show:
- that the script can read the database as its owner;
- what the person must do to accept a shared calendar, on a computer and on a phone;
- how many calendars and shares Google allows in a day. If there are more, the script spreads them over several days;
- that stopping the sharing removes the calendar from the person's list.

If one of these fails, work stops and the owner chooses again between the approaches.

## 8. Needed from the owner

- The agreement of the person whose Google account owns the Firebase project. They paste the script once and approve its access to the database and to Calendar.
- One Gmail address for the test.
- Contractors should know that their Gmail is stored and used for this.

## 9. Checks

- **Database:** nobody but an admin reads or writes a Gmail address.
- **Script logic**, tested without Google: every row of both tables in section 5, a stopped run, a failed read, and two works with the same name.
- **Screens:** adding, changing and clearing an address; not visible to other roles.
- **By hand:** one contractor and one team member with real calendars, through every row of the second table.

## 10. Order

The owner approved this design on 2026-12-16, and the owner of the Google account agreed to run the script. It goes live together with Roles and access, because it relies on each project's list of people. The proof in section 7 needs neither and comes first.
