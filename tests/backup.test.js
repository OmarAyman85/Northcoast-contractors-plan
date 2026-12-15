import { expect, test } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import { checkBackup, decodeDocs, encodeDocs } from '../src/logic/backup.js'

const docs = [
  { path: 'projects/p1', data: { name: 'One', managers: ['a@b.co'] } },
  { path: 'projects/p1/comments/c', data: { text: 'ملاحظة', at: Timestamp.fromMillis(1700000000123) } },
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
