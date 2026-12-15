import { Timestamp } from 'firebase/firestore'

const VERSION = 1
const MAX_BYTES = 1_040_000 // Firestore refuses a document over 1 MiB
const PATH = /^(?:projects\/([^/]+)\/(images|units|trades|works|comments)|(members|contractors|projects|log|chat))\/([^/]+)$/
const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x)

const text = (x) => typeof x === 'string'
const number = Number.isFinite
const flag = (x) => typeof x === 'boolean'
const time = (x) => isObject(x) && number(x.$ts)
const texts = (x) => Array.isArray(x) && x.every(text)
const positive = (x) => number(x) && x > 0
const orNull = (check) => (x) => x === null || check(x)
const day = orNull((x) => text(x) && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)))
const words = { by: text, name: text, text, at: time }

// what the screens rely on; a document without these could stop the app for everyone
const FIELDS = {
  members: { uid: text, name: text, role: (x) => ['admin', 'manager', 'supervisor'].includes(x), active: flag },
  contractors: { name: text },
  projects: { name: text, description: text, unitWord: text, managers: texts, supervisors: texts, planWidth: positive, planHeight: positive },
  images: { data: text },
  units: { label: text, title: text, building: text, mock: flag, pm: texts, sup: texts, rect: (r) => isObject(r) && [r.x, r.y, r.w, r.h].every(number) },
  trades: { name: text, order: number, weight: (x) => number(x) && x >= 0 },
  works: {
    unitId: text, tradeId: text, step: text, order: number, contractorIds: texts, done: flag, start: day, deadline: day,
    postponed: (x) => number(x) && x >= 0, note: text,
  },
  comments: { ...words, unitId: text, tradeId: orNull(text) },
  log: { ...words, projectId: orNull(text) },
  chat: words,
}

const reserved = (name) => name === '' || /^__.*__$/.test(name)
// Firestore cannot store a list directly inside a list
const storable = (x, inList = false) =>
  Array.isArray(x) ? !inList && x.every((y) => storable(y, true)) : !isObject(x) || Object.entries(x).every(([k, v]) => !reserved(k) && storable(v))

function good(d) {
  const match = isObject(d) && text(d.path) && isObject(d.data) && d.path.match(PATH)
  if (!match) return false
  const [, project = 'p', inside, top, id] = match
  return (
    [project, id].every((name) => !reserved(name) && name !== '.' && name !== '..') &&
    Object.entries(FIELDS[inside ?? top]).every(([field, check]) => check(d.data[field])) &&
    storable(d.data) &&
    new TextEncoder().encode(JSON.stringify(d.data)).length <= MAX_BYTES
  )
}

// Only top-level fields can hold a time in our documents
const mapFields = (data, fn) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, fn(v)]))

export const encodeDocs = (docs) => ({
  version: VERSION,
  exportedAt: new Date().toISOString(),
  docs: docs.map(({ path, data }) => ({ path, data: mapFields(data, (v) => (v instanceof Timestamp ? { $ts: v.toMillis() } : v)) })),
})

export const decodeDocs = (backup) =>
  backup.docs.map(({ path, data }) => ({ path, data: mapFields(data, (v) => (time(v) ? Timestamp.fromMillis(v.$ts) : v)) }))

/** Checks the whole file before anything is written. */
export function checkBackup(content) {
  const refuse = (error) => ({ ok: false, error })
  let backup
  try {
    backup = JSON.parse(content)
  } catch {
    return refuse('This file is not a backup, or it is damaged.')
  }
  if (!isObject(backup) || backup.version !== VERSION || !Array.isArray(backup.docs)) return refuse('This is not a SCAS Residential backup file.')
  if (!backup.docs.length) return refuse('This backup is empty.')
  const bad = backup.docs.find((d) => !good(d))
  if (bad !== undefined) return refuse(`This backup has a damaged item (${bad?.path ?? 'without a name'}), so nothing was restored.`)
  return { ok: true, backup }
}
