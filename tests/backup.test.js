import { expect, test } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import { checkBackup, decodeDocs, encodeDocs } from '../src/logic/backup.js'

const project = { name: 'One', description: '', unitWord: 'villa', managers: ['a@b.co'], supervisors: [], planWidth: 700, planHeight: 400 }
const docs = [
  { path: 'projects/p1', data: project },
  { path: 'projects/p1/comments/c', data: { unitId: 'u', tradeId: null, by: 'a@b.co', name: 'Ann', text: 'ملاحظة', at: Timestamp.fromMillis(1700000000123) } },
]
const file = (change) => JSON.stringify({ ...encodeDocs(docs), ...change })

test('encoding then decoding gives the same documents', () => {
  const { ok, backup } = checkBackup(file())
  expect(ok).toBe(true)
  expect(decodeDocs(backup)).toEqual(docs)
})
test.each([
  ['not JSON', '<html>'],
  ['nothing', 'null'],
  ['another version', file({ version: 2 })],
  ['no version', file({ version: undefined })],
  ['no documents', file({ docs: [] })],
  ['an unknown collection', file({ docs: [{ path: 'secrets/x', data: {} }] })],
  ['an unknown part of a project', file({ docs: [{ path: 'projects/p/secrets/x', data: {} }] })],
  ['a path that is no document', file({ docs: [{ path: 'projects', data: {} }] })],
  ['a document without data', file({ docs: [{ path: 'projects/p' }] })],
])('refuses %s', (_, text) => {
  expect(checkBackup(text)).toEqual({ ok: false, error: expect.stringMatching(/backup/) })
})

const one = (path, data) => checkBackup(file({ docs: [{ path, data }] }))
const work = { unitId: 'u', tradeId: 't', step: '', order: 0, contractorIds: [], done: false, start: null, deadline: '2026-12-20', postponed: 0, note: '' }
test.each([
  ['a project without a name', 'projects/p', {}],
  ['managers that are not a list', 'projects/p', { ...project, managers: 'a' }],
  ['an unknown role', 'members/a@b.co', { uid: 'u', name: 'A', role: 'owner', active: true }],
  ['a person without an account ID', 'members/a@b.co', { name: 'A', role: 'admin', active: true }],
  ['a unit without a place on the plan', 'projects/p/units/u', { label: '1', title: '1', building: '', mock: false, pm: [], sup: [], rect: {} }],
  ['a weight below 0', 'projects/p/trades/t', { name: 'T', weight: -1, order: 0 }],
  ['a deadline that is no date', 'projects/p/works/w', { ...work, deadline: 'soon' }],
  ['a list inside a list', 'projects/p/works/w', { ...work, extra: [[1]] }],
  ['a field name the database keeps for itself', 'projects/p/works/w', { ...work, __x__: 1 }],
  ['a comment without a time', 'projects/p/comments/c', { unitId: 'u', tradeId: null, by: 'a', name: 'A', text: 'hi', at: null }],
  ['an item over the size limit', 'projects/p/images/plan', { data: 'x'.repeat(1_048_000) }],
  ['a name the database does not allow', 'contractors/..', { name: 'A' }],
])('refuses %s before anything is written, and names the item', (_, path, data) => {
  const { ok, error } = one(path, data)
  expect(ok).toBe(false)
  expect(error).toContain(path)
})
test('accepts a good work', () => expect(one('projects/p/works/w', work).ok).toBe(true))
