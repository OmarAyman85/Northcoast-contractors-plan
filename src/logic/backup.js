import { Timestamp } from 'firebase/firestore'

const VERSION = 1
const PATH = /^((members|contractors|projects|log|chat)\/[^/]+|projects\/[^/]+\/(images|units|trades|works|comments)\/[^/]+)$/
const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x)

// Only top-level fields can hold a time in our documents
const mapFields = (data, fn) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, fn(v)]))

export const encodeDocs = (docs) => ({
  version: VERSION,
  exportedAt: new Date().toISOString(),
  docs: docs.map(({ path, data }) => ({ path, data: mapFields(data, (v) => (v instanceof Timestamp ? { $ts: v.toMillis() } : v)) })),
})

export const decodeDocs = (backup) =>
  backup.docs.map(({ path, data }) => ({
    path,
    data: mapFields(data, (v) => (isObject(v) && typeof v.$ts === 'number' ? Timestamp.fromMillis(v.$ts) : v)),
  }))

/** Checks the whole file before anything is written. */
export function checkBackup(text) {
  const refuse = (error) => ({ ok: false, error })
  let backup
  try {
    backup = JSON.parse(text)
  } catch {
    return refuse('This file is not a backup, or it is damaged.')
  }
  if (!isObject(backup) || backup.version !== VERSION || !Array.isArray(backup.docs)) return refuse('This is not a Northcoast Plan backup file.')
  if (!backup.docs.length) return refuse('This backup is empty.')
  if (!backup.docs.every((d) => isObject(d) && PATH.test(d.path) && isObject(d.data))) return refuse('This backup contains something unexpected, so nothing was restored.')
  return { ok: true, backup }
}
