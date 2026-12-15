import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const fake = vi.hoisted(() => ({}))
vi.mock('../src/data/firebase.js', () => ({ db: {}, auth: { authStateReady: async () => {} }, local: true }))
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_, next) => (next({ email: 'me@example.com' }), () => {}), sendPasswordResetEmail: vi.fn(), signInWithEmailAndPassword: vi.fn(), signOut: vi.fn(),
}))
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), query: vi.fn(), where: vi.fn(), doc: (_, ...path) => path.join('/'),
  onSnapshot: (path, _, next) => (next({ exists: () => true, data: () => ({ active: true, name: 'Me', role: 'manager' }), metadata: {} }), () => {}),
  getDocFromServer: async (path) => ({ exists: () => fake.saved.includes(path) }),
  waitForPendingWrites: () => fake.sending, terminate: async () => fake.calls.push('closed'), clearIndexedDbPersistence: async () => fake.calls.push('cleared'),
}))

async function open() {
  vi.resetModules()
  const [{ SessionProvider }, { useSession }, { createOutbox }] = await Promise.all([import('../src/data/session.jsx'), import('../src/data/contexts.js'), import('../src/data/outbox.js')])
  const Gate = () => {
    const s = useSession()
    fake.session = s
    return s.state === 'sending' ? <button type="button" onClick={s.skipSending}>skip</button> : <p>{s.state} {s.notice}</p>
  }
  render(<SessionProvider><Gate /></SessionProvider>)
  return createOutbox(localStorage)
}
const wait = (ms) => act(() => new Promise((r) => setTimeout(r, ms)))
const change = (n) => ({ checkPath: 'log/' + n, label: 'change ' + n })
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  fake.calls = []
  fake.saved = []
  fake.sending = new Promise((done) => (fake.sent = done))
  vi.spyOn(console, 'error').mockImplementation(() => {}) // jsdom cannot reload
})
afterEach(() => vi.restoreAllMocks())

test('nothing stored is removed before the waiting changes are sent, however long it takes', async () => {
  const box = await open()
  box.add(change(1))
  vi.useFakeTimers()
  act(() => void fake.session.refresh())
  await act(() => vi.advanceTimersByTimeAsync(600_000))
  vi.useRealTimers()
  expect(fake.session.state).toBe('sending')
  expect(fake.calls).toEqual([])
  fake.saved = ['log/1']
  box.done('log/1')
  fake.sent()
  await wait(300)
  expect(fake.calls).toEqual(['closed', 'cleared'])
  expect(sessionStorage.getItem('np_notice')).toBeNull()
})
test('a change refused before or during the reload is named after it', async () => {
  const box = await open()
  box.add(change(1))
  box.refuse(change(1))
  box.add(change(2)) // left from an earlier visit, and not on the server
  act(() => void fake.session.refresh())
  fake.sent()
  await wait(300)
  expect(fake.calls).toEqual(['closed', 'cleared'])
  cleanup()
  await open()
  expect(screen.getByText('ready Not saved: change 1; change 2')).toBeVisible()
})
test('closing the app while it is sending does not lose the changes at the next start', async () => {
  localStorage.setItem('np_clear', 'send')
  localStorage.setItem('np_outbox', JSON.stringify([change(1)]))
  await open()
  await wait(50)
  expect(fake.session.state).toBe('sending')
  expect(fake.calls).toEqual([])
  fake.saved = ['log/1']
  fake.sent()
  await wait(300)
  expect(fake.calls).toEqual(['closed', 'cleared'])
})
test('without a connection the person may go on, and is told what was lost', async () => {
  const box = await open()
  box.add(change(1))
  act(() => void fake.session.refresh())
  await userEvent.click(screen.getByRole('button', { name: 'skip' }))
  await wait(300)
  expect(fake.calls).toEqual(['closed', 'cleared'])
  expect(sessionStorage.getItem('np_notice')).toBe('Not saved: change 1')
  expect(box.list()).toEqual([])
})
