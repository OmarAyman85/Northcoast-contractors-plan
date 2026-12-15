import { beforeEach, expect, test } from 'vitest'
import { createOutbox, settleOutbox } from '../src/data/outbox.js'

beforeEach(() => localStorage.clear())
const tick = { checkPath: 'log/1', label: 'marked done: Painting' }
const note = { checkPath: 'log/2', label: 'commented: hi' }

test('an unconfirmed change is still known after a restart', () => {
  createOutbox(localStorage).add(tick)
  expect(createOutbox(localStorage).list()).toEqual([tick])
})
test('a confirmed change is forgotten', () => {
  const box = createOutbox(localStorage)
  box.add(tick)
  box.add(note)
  box.done('log/1')
  expect(box.list()).toEqual([note])
})
test('a refused change can still be named when the access ends right after', () => {
  const box = createOutbox(localStorage)
  box.add(tick)
  box.add(note)
  box.refuse(tick)
  expect(box.list()).toEqual([note])
  expect(createOutbox(localStorage).lost()).toEqual([tick.label, note.label])
})
test('reports only the changes the server does not have, once', async () => {
  const box = createOutbox(localStorage)
  box.add(tick)
  box.add(note)
  expect(await settleOutbox(box, async (path) => path === 'log/2')).toEqual([tick.label])
  expect(box.list()).toEqual([])
})
test('keeps the list when the server cannot be reached', async () => {
  const box = createOutbox(localStorage)
  box.add(tick)
  expect(await settleOutbox(box, async () => { throw new Error('offline') })).toEqual([])
  expect(box.list()).toEqual([tick])
})
test('damaged or full storage never stops the app', () => {
  localStorage.setItem('np_outbox', '{oops')
  expect(createOutbox(localStorage).list()).toEqual([])
  const full = { getItem: () => null, setItem: () => { throw new Error('full') } }
  expect(() => createOutbox(full).add(tick)).not.toThrow()
})
