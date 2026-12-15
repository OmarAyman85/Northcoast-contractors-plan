const rule = (group, key, text, more) => ({ group, key, text, project: false, ...more })
const inside = { project: true }

/** Everything a role can be given. `needs`: does nothing without that rule. `project`: about what is inside one project. firestore.rules enforces each. */
export const RULES = [
  rule('where', 'allProjects', 'Every project, not only assigned ones'),
  rule('see', 'seeContractors', 'Contractor names'),
  rule('see', 'seeComments', 'Comments and notes', inside),
  rule('see', 'chat', 'Team chat, read and write'),
  rule('see', 'history', 'Everyone’s History', { note: 'Shows names of projects and contractors, and parts of comments' }),
  rule('do', 'tick', 'Tick works and steps', inside),
  rule('do', 'comment', 'Write comments and notes', { ...inside, needs: 'seeComments' }),
  rule('do', 'works', 'Add, rename and remove works and steps', inside),
  rule('do', 'assign', 'Assign contractors to works', { ...inside, needs: 'seeContractors' }),
  rule('do', 'contractorList', 'Add and rename contractors', { needs: 'seeContractors' }),
  rule('do', 'dates', 'Set and reset dates', inside),
  rule('do', 'weights', 'Set weights', inside),
  rule('do', 'details', 'Edit project details, team names and photos', inside),
  rule('do', 'addProjects', 'Add projects'),
  rule('do', 'deleteProjects', 'Delete projects', { ...inside, needs: 'seeComments' }),
]
const byKey = new Map(RULES.map((r) => [r.key, r]))

const on = (...keys) => Object.fromEntries(keys.map((k) => [k, true]))
const supervisor = on('seeContractors', 'seeComments', 'chat', 'tick', 'comment')
const manager = { ...supervisor, ...on('works', 'assign', 'contractorList', 'dates', 'weights', 'details') }
export const STARTING_ROLES = [
  { id: 'admin', name: 'Admin', order: 0, rules: {} }, // its rights come from the id
  { id: 'projectManager', name: 'Project manager', order: 1, rules: { ...manager } },
  { id: 'manager', name: 'Manager', order: 2, rules: manager },
  { id: 'supervisor', name: 'Supervisor', order: 3, rules: supervisor },
]

/** Switches one rule, with the one it needs or those that need it. */
export function setRule(rules, key, value) {
  const next = { ...rules, [key]: value }
  const { needs } = byKey.get(key)
  if (value && needs) next[needs] = true
  if (!value) for (const r of RULES) if (r.needs === key && rules[r.key]) next[r.key] = false
  return next
}

/** What this person may do. Anything missing means no. */
export function makeCan(member, roles, projects) {
  const admin = member.role === 'admin'
  const rules = roles.find((r) => r.id === member.role)?.rules ?? {}
  const has = (key) => admin || (rules[key] === true && (!byKey.get(key).needs || rules[byKey.get(key).needs] === true))
  const onProject = (id) => has('allProjects') || !!projects.find((p) => p.id === id)?.people?.includes(member.id)
  return { admin, onProject, may: (key, projectId) => has(key) && (projectId === undefined || !byKey.get(key).project || onProject(projectId)) }
}

/** Who is on a project, also for one saved before roles existed. */
export function peopleOf(project, members) {
  if (project.people) return project.people
  const still = (list, role) => (list ?? []).filter((id) => members.some((m) => m.id === id && m.role === role))
  return [...still(project.managers, 'manager'), ...still(project.supervisors, 'supervisor')]
}

const SIGHT = RULES.filter((r) => r.group !== 'do').map((r) => r.key)

/** What could be seen before and no longer can. Both: {rules: [keys], projects: [ids]} */
export const lostAccess = (before, after) => ({
  rules: before.rules.filter((k) => SIGHT.includes(k) && !after.rules.includes(k)),
  projects: before.projects.filter((id) => !after.projects.includes(id)),
})
