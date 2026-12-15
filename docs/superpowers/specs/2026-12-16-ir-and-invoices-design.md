# IR ticks and Invoices

The owner asked for both on 2026-12-16, and to have them built without further questions. Items marked **[call]** are the builder's choices, for the owner to check afterwards.

## 1. IR ticks under Electric → First fix

**What was asked:** two ticks under the first fix of electricity: "IR submitted" and "IR approved".

- The first fix of the electric work, in every unit and project, shows two more ticks under its name: **IR submitted** and **IR approved**.
- They show for a step called "First fix" in a work whose name starts with "Electric", so both "Electric" and "Electrical" count **[call]**. In a project where the electric work is not split into steps, they appear once it is split.
- Approving also marks it submitted. Taking back "submitted" also takes back "approved" **[call]**.
- They do not change the progress or the "done" tick **[call]**. They say where the inspection request is, not how much work is finished.
- Whoever may tick works may tick them. Others see them as text.
- Each change goes to History.

Considered: adding them as two ordinary steps (they would change the percentage and ask for a contractor and dates), or ticks on every step (not asked for).

## 2. Invoices

**What was asked:** the home page has two sections: the projects as they are now, and **Invoices**, with the same projects. Inside, three statuses: Finished, Submitted, Approved. What is entered is a code and a name only.

**Home**
- A heading **Projects** above today's cards, then a heading **Invoices** with a smaller card for each project: its name and how many invoices are in each status.

**Invoices of a project**
- Three groups: **Finished**, **Submitted**, **Approved**, each with its count. Each invoice shows its code and name.
- A form with **Code** and **Name**. A new invoice starts in Finished **[call]**.
- An invoice is moved to another status with three small buttons on its row, in either direction **[call]**.
- Code and name can be corrected. Removing needs two taps.
- A code is unique within a project, ignoring capitals **[call]**. Both fields are required.
- It has its own address, so Back and reload work.

**Who sees it**
- Two new rules in Roles and access: **Invoices** (See), and **Add, change and remove invoices** (Do, needs the first).
- Both start switched off for every role except Admin **[call]**, because invoices are private by nature. The admin switches them on.
- Like everything else in a project, they apply only to the projects a person is on.
- Someone without the rule sees no Invoices section, and no "Projects" heading, since there is only one section.

**Data**
- `projects/{p}/invoices/{id}`: `{ code, name, status: 'finished' | 'submitted' | 'approved' }` with who changed it and when.
- Invoices are in backups, and go when the project is deleted. Older backups still restore.
- Every change goes to History with the code. Switching on "Everyone's History" therefore shows invoice codes, and its note says so.

Considered: one list of invoices for all projects (the owner asked for them inside projects), or amounts, dates and files (the owner said a code and a name only).

## 3. Checks

- **Database:** both invoice rules on and off, on assigned and unassigned projects; a wrong status, an empty code, and extra fields are refused; IR ticks need "Tick works and steps" and cannot carry another change.
- **Screens:** every line above, with the rule on and off, at phone and computer width.
- **Backup** with invoices and IR ticks, and an older one without.
