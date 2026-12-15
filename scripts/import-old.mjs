// One-time import: node scripts/import-old.mjs <old index.html> <out.backup.json>
// Reads the lists built into the old page and writes a file for the app's Restore.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { encodeDocs } from '../src/logic/backup.js'

const STEPS = { Electric: ['First fix', 'Second fix', 'Final fix'], Plumbing: ['First fix', 'Final fix'] }
const RENAMED = {
  'block works': ['Block works'],
  'electric first fix': ['Electric', 'First fix'],
  'plumbing water supply&ac drain': ['Plumbing', 'First fix'],
  'ceramic flooring': ['Ceramic flooring'],
  'bathroom walls': ['Bathroom walls'],
  'plaster first fix': ['Plastering', 'First fix'],
  'final plaster ceiling': ['Plastering', 'Final ceiling'],
  'final plasterwalls': ['Plastering', 'Final walls'],
}
// the order today's page shows them in
const ORDER = ['Block works', 'Electric', 'Plumbing', 'Plastering', 'Ceramic flooring', 'Bathroom walls', 'Painting']
const EXPECTED = { almond: { units: 16, works: 192, done: 45 }, seafront: { units: 18, works: 126, done: 0 } }

export function convert(D, images) {
  const docs = []
  const contractors = new Map()
  const contractorId = (name) => {
    const key = name.toLowerCase()
    if (!contractors.has(key)) contractors.set(key, { id: 'c' + (contractors.size + 1), name })
    return contractors.get(key).id
  }
  for (const [p, d] of Object.entries(D)) {
    const add = (path, data) => docs.push({ path: `projects/${p}${path}`, data })
    add('', { name: d.name, description: d.sub, unitWord: d.uw, planWidth: d.vw, planHeight: d.vh, managers: [], supervisors: [] })
    for (const [slot, data] of Object.entries(images[p])) add('/images/' + slot, { data })
    const trades = new Map()
    for (const [label, u] of Object.entries(d.units)) {
      const [x, y, w, h] = u.rect
      add('/units/' + label, { label, building: u.b, title: u.title, rect: { x, y, w, h }, mock: u.mock, pm: [], sup: [] })
      const works = []
      for (const t of u.trades) {
        const known = RENAMED[t.n.toLowerCase()]
        const [name, step = ''] = known ?? [t.n]
        works.push({ name, step, t, known })
        if (step === 'First fix') (STEPS[name] ?? []).slice(1).forEach((s) => works.push({ name, step: s }))
      }
      works.forEach(({ name, step, t, known }, order) => {
        if (!trades.has(name)) {
          trades.set(name, 't' + (trades.size + 1))
          add('/trades/' + trades.get(name), { name, weight: 1, order: known ? ORDER.indexOf(name) : trades.size - 1 })
        }
        const people = (t?.w ?? '').split('&').map((s) => s.trim()).filter(Boolean)
        add(`/works/${label}-${order + 1}`, {
          unitId: label, tradeId: trades.get(name), step, order, contractorIds: people.map(contractorId), done: t?.d ?? false,
          start: null, deadline: null, postponed: 0, note: t?.note ?? '', updatedBy: 'import', updatedAt: null,
        })
      })
    }
  }
  return encodeDocs([...[...contractors.values()].map(({ id, name }) => ({ path: 'contractors/' + id, data: { name } })), ...docs])
}

function main([from, to]) {
  const html = readFileSync(from, 'utf8')
  const find = (re, what) => html.match(re)?.[1] ?? fail(`Could not find ${what} in the old page`)
  const D = JSON.parse(find(/^const D=(\{.*\});?\s*$/m, 'the project data'))
  const plan = (id) => find(new RegExp(`id="pb-${id}".*?<img[^>]*src="(data:image/[^"]+)"`), `the plan of ${id}`)
  const cover = (id) => find(new RegExp(`^const BG=.*?\\b${id}:'(data:image/[^']+)'`, 'm'), `the home picture of ${id}`)
  const images = Object.fromEntries(Object.keys(D).map((id) => [id, { plan: plan(id), cover: cover(id) }]))
  const backup = convert(D, images)
  for (const [id, want] of Object.entries(EXPECTED)) {
    const of = (part) => backup.docs.filter((d) => d.path.startsWith(`projects/${id}/${part}/`)).map((d) => d.data)
    const got = { units: of('units').length, works: of('works').length, done: of('works').filter((w) => w.done).length }
    console.log(id, got)
    if (JSON.stringify(got) !== JSON.stringify(want)) fail(`Expected ${JSON.stringify(want)}`)
  }
  const largest = Math.max(...backup.docs.map((d) => JSON.stringify(d).length))
  if (largest > 1_000_000) fail('A picture is too large for the database')
  writeFileSync(to, JSON.stringify(backup))
  console.log(`${backup.docs.length} documents written to ${to}`)
}
function fail(message) {
  console.error(message)
  process.exit(1)
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2))
