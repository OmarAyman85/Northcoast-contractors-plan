import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// a database whose every answer is given by the test
const fake = vi.hoisted(() => ({ listeners: [], server: {} }))
vi.mock('../src/data/firebase.js', () => ({ db: {}, auth: {}, local: true }))
vi.mock('../src/data/setupAccess.js', () => ({ setupAccess: vi.fn() }))
vi.mock('firebase/firestore', () => {
  const ref = (_, ...path) => ({ path: path.join('/') })
  return {
    collection: ref, doc: ref, where: (...w) => w.join(' '), orderBy: () => '', limit: () => '',
    query: (r, ...more) => ({ ...r, more: more.filter(Boolean).join() }),
    onSnapshot(target, ...rest) {
      const [next, error] = rest.filter((x) => typeof x === 'function')
      const l = { ...target, next, error, on: true }
      fake.listeners.push(l)
      return () => (l.on = false)
    },
    getDocFromServer: async ({ path }) => {
      if (fake.server[path] === 'refused') throw Object.assign(new Error('x'), { code: 'permission-denied' })
      return { exists: () => fake.server[path] === true }
    },
    waitForPendingWrites: async () => {}, Timestamp: class {}, serverTimestamp: () => null,
  }
})
const { DataProvider } = await import('../src/data/DataProvider.jsx')
const { useData, SessionContext, ToastContext } = await import('../src/data/contexts.js')
const { setupAccess } = await import('../src/data/setupAccess.js')
const { STARTING_ROLES } = await import('../src/logic/access.js')

const on = (path) => fake.listeners.filter((l) => l.on && l.path === path)
const snap = (docs, fromCache) => ({
  docs: docs.map(({ id, ...data }) => ({ id, data: () => data })), metadata: { fromCache: !!fromCache }, exists: () => true, data: () => ({}),
})
const answer = (path, docs, fromCache) => act(async () => on(path).forEach((l) => l.next(snap(docs, fromCache))))
const refuse = (path) => act(async () => on(path).forEach((l) => { l.on = false; l.error(new Error('refused')) }))
const project = (id, more) => ({ id, name: 'Project ' + id, people: ['me'], ...more })
const PARTS = ['units', 'works', 'trades']
const openParts = async (id) => { for (const part of PARTS) await answer(`projects/${id}/${part}`, []) }

const Shown = () => {
  const { projects, can } = useData()
  return <p>Open: {projects.map((p) => p.name).join()} {can.may('seeContractors') ? 'names' : 'no names'}</p>
}
let shownToo = null
let notice = null
const toast = vi.fn()
const refresh = vi.fn()
const signOut = vi.fn()
const ui = (role) => (
  <SessionContext value={{ refresh, signOut, notice }}>
    <ToastContext value={toast}>
    <DataProvider member={{ id: 'me', name: 'Me', role }}><Shown />{shownToo}</DataProvider>
    </ToastContext>
  </SessionContext>
)
const rolesWith = (changes) => STARTING_ROLES.map((r) => (r.id === 'manager' ? { ...r, rules: { ...r.rules, ...changes } } : r))
async function start({ role = 'manager', rules, projects = [project('p')] } = {}) {
  const view = render(ui(role))
  await answer('roles', rolesWith(rules))
  await answer('projects', projects)
  await answer('contractors', [])
  for (const p of projects) await openParts(p.id)
  return view
}
beforeEach(() => {
  fake.listeners = []
  fake.server = {}
  shownToo = notice = null
  localStorage.clear()
  vi.clearAllMocks()
})
afterEach(() => vi.useRealTimers())

test.each([['manager', {}, 'people array-contains me'], ['manager', { allProjects: true }, undefined], ['admin', {}, undefined]])('%s %j asks for projects %s', async (role, rules, more) => {
  await start({ role, rules })
  expect(on('projects').length).toBeGreaterThan(0)
  for (const l of on('projects')) expect(l.more).toBe(more)
  expect(screen.getByText(/Open: Project p/)).toBeVisible()
})
test('contractors are not asked for without the right to see them, and the app still opens', async () => {
  await start({ rules: { seeContractors: false } })
  expect(fake.listeners.filter((l) => l.path === 'contractors')).toEqual([])
  expect(screen.getByText('Open: Project p no names')).toBeVisible()
})
test('a project refused at first, because it is just being created, is asked for again', async () => {
  await start()
  vi.useFakeTimers()
  await answer('projects', [project('p'), project('new')])
  await refuse('projects/new/units')
  await refuse('projects/new/works')
  await refuse('projects/new/trades')
  expect(on('projects/new/units')).toEqual([])
  await act(() => vi.advanceTimersByTimeAsync(2100))
  await openParts('new')
  expect(screen.getByText(/Project new/)).toBeVisible()
})
test('the plan of a project just created stays, although the server refuses it at first', async () => {
  const Plan = () => <p>plan {String(useData().useImage('p', 'plan'))}</p>
  shownToo = <Plan />
  await start()
  vi.useFakeTimers()
  const picture = () => act(async () => on('projects/p/images/plan').forEach((l) => l.next({ data: () => ({ data: 'PIC' }) })))
  await picture()
  await refuse('projects/p/images/plan')
  expect(screen.getByText('plan PIC')).toBeVisible()
  await act(() => vi.advanceTimersByTimeAsync(2100))
  expect(on('projects/p/images/plan').length).toBeGreaterThan(0)
})
test('what was not saved before a reload is said after it, also without a role', async () => {
  notice = 'Not saved: marked done: Painting'
  render(ui('client'))
  await answer('roles', STARTING_ROLES)
  expect(toast).toHaveBeenCalledExactlyOnceWith('Not saved: marked done: Painting')
})
test('someone whose role is gone is told so', async () => {
  render(ui('client'))
  await answer('roles', STARTING_ROLES, true)
  expect(screen.queryByText(/Your role was removed/)).toBeNull() // this device may just not know the role yet
  await answer('roles', STARTING_ROLES)
  expect(screen.getByText('Your role was removed. Ask an admin to give you a new one.')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(signOut).toHaveBeenCalled()
})
test('the first admin sets up the roles, once', async () => {
  setupAccess.mockResolvedValue(true)
  render(ui('admin'))
  await answer('roles', [], true)
  expect(setupAccess).not.toHaveBeenCalled()
  await answer('roles', [])
  await answer('roles', [])
  expect(setupAccess).toHaveBeenCalledOnce()
  await answer('roles', STARTING_ROLES)
  await answer('projects', [])
  await answer('contractors', [])
  expect(screen.getByText(/Open:/)).toBeVisible()
})
test('a failed setup can be tried again', async () => {
  setupAccess.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(true)
  render(ui('admin'))
  await answer('roles', [])
  expect(await screen.findByText('Could not prepare roles. Check the connection and try again.')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(setupAccess).toHaveBeenCalledTimes(2)
})
test('others wait until an admin has set it up', async () => {
  render(ui('manager'))
  await answer('roles', [])
  expect(setupAccess).not.toHaveBeenCalled()
  expect(screen.getByText('The app is being updated. Try again in a few minutes.')).toBeVisible()
})

test('losing sight of something clears this device, once', async () => {
  await start()
  expect(refresh).not.toHaveBeenCalled()
  await answer('roles', rolesWith({ seeComments: false }))
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
  await answer('roles', rolesWith({ seeComments: false }))
  expect(refresh).toHaveBeenCalledOnce()
})
test('losing a project clears this device, a deleted project does not', async () => {
  await start({ projects: [project('p'), project('q'), project('r')] })
  fake.server = { 'projects/q': false, 'projects/r': 'refused' }
  await answer('projects', [project('p'), project('r')])
  expect(refresh).not.toHaveBeenCalled()
  await answer('projects', [project('p')])
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
})
test('gaining a right or losing an editing one does not', async () => {
  await start()
  await answer('roles', rolesWith({ history: true, dates: false }))
  expect(refresh).not.toHaveBeenCalled()
})
test('what was lost while the app was closed is cleared at the next start', async () => {
  const { unmount } = await start()
  unmount()
  fake.listeners = []
  render(ui('manager'))
  await answer('roles', rolesWith({ chat: false }), true)
  await answer('projects', [project('p')], true)
  expect(refresh).not.toHaveBeenCalled() // not heard from the server yet
  await answer('roles', rolesWith({ chat: false }))
  await answer('projects', [project('p')])
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
})
