// @vitest-environment node
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const SOURCE = readFileSync('calendar/Code.gs', 'utf8').replace("FIREBASE_PROJECT = ''", "FIREBASE_PROJECT = 'demo'")
const OWNER = 'owner@gmail.example'

const value = (x) =>
  x === null ? { nullValue: null } : typeof x === 'string' ? { stringValue: x } : typeof x === 'boolean' ? { booleanValue: x }
    : Array.isArray(x) ? { arrayValue: x.length ? { values: x.map(value) } : {} } : { integerValue: String(x) }

/** A small Google: the database and Calendar over the web, and what Apps Script offers. */
function google(db) {
  const props = {}
  const calendars = {}
  const calls = []
  const g = { db, props, calendars, calls, fail: null, triggers: [], locked: false, page: 2, n: 0 }
  const docsOf = (path) => Object.entries(db[path] ?? {}).map(([id, data]) => ({
    name: `projects/demo/databases/(default)/documents/${path}/${id}`,
    fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, value(v)])),
  }))
  const paged = (list, params, key, size = g.page) => {
    const from = Number(params.get('pageToken') ?? 0)
    return [200, { [key]: list.slice(from, from + size), ...(from + size < list.length && { nextPageToken: String(from + size) }) }]
  }
  function answer(method, address, body) {
    const url = new URL(address)
    const path = decodeURIComponent(url.pathname)
    if (url.host === 'firestore.googleapis.com') {
      const at = path.split('/documents')[1]
      if (at.endsWith(':runQuery')) {
        const parent = at.slice(1, -':runQuery'.length)
        const { from, where, orderBy, limit } = body.structuredQuery
        let docs = docsOf((parent ? parent + '/' : '') + from[0].collectionId)
        if (where) docs = docs.filter((d) => d.fields.deadline.stringValue > '')
        if (orderBy) docs.reverse()
        docs = docs.slice(0, limit ?? Infinity)
        return [200, docs.length ? docs.map((document) => ({ document })) : [{ readTime: 'now' }]]
      }
      const [status, data] = paged(docsOf(at.slice(1)), url.searchParams, 'documents')
      return [status, data.documents.length ? data : {}] // an empty list has no key at all
    }
    const [, id, part, item] = path.match(/^\/calendar\/v3\/calendars(?:\/([^/]+)(?:\/([^/]+)(?:\/([^/]+))?)?)?$/)
    if (!id) {
      const made = 'cal' + ++g.n
      calendars[made] = { summary: body.summary, acl: { ['user:' + OWNER]: { role: 'owner', scope: { type: 'user', value: OWNER } } }, events: {} }
      return [200, { id: made }]
    }
    const cal = calendars[id]
    if (!cal) return [404, {}]
    if (!part) {
      if (method === 'delete') return delete calendars[id], [204, null]
      if (method === 'patch') cal.summary = body.summary
      return [200, { id, summary: cal.summary }]
    }
    if (part === 'acl') {
      if (method === 'get') return paged(Object.entries(cal.acl).map(([id, r]) => ({ id, ...r })), url.searchParams, 'items')
      if (method === 'delete') return delete cal.acl[item], [204, null]
      if (body.scope.value === OWNER) return [403, { error: { errors: [{ reason: 'cannotChangeOwnAcl' }] } }]
      if (body.scope.value.startsWith('bad')) return [400, { error: { message: 'Invalid' } }]
      cal.acl['user:' + body.scope.value] = { role: body.role, scope: body.scope }
      return [200, {}]
    }
    if (method === 'get') return paged(Object.values(cal.events).filter((e) => e.status === 'confirmed' || (url.searchParams.get('showDeleted') === 'true' && !e.old)), url.searchParams, 'items')
    if (method === 'delete') {
      if (cal.events[item]?.status !== 'confirmed') return [410, {}]
      cal.events[item].status = 'cancelled'
      return [204, null]
    }
    if (method === 'post') {
      if (cal.events[body.id]) return [409, {}]
      if (!/^[a-v0-9]{5,1024}$/.test(body.id)) return [400, {}]
      cal.events[body.id] = { status: 'confirmed', ...body }
      return [200, {}]
    }
    cal.events[item] = { id: item, ...body }
    return [200, {}]
  }
  const globals = {
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => props[k] ?? null, getProperties: () => ({ ...props }),
      setProperty: (k, v) => void (props[k] = String(v)), deleteProperty: (k) => void delete props[k],
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !g.locked, releaseLock() {} }) },
    Utilities: { sleep() {} },
    console: { log() {}, warn() {} },
    ScriptApp: {
      getOAuthToken: () => 't',
      getProjectTriggers: () => [...g.triggers],
      deleteTrigger: (t) => void g.triggers.splice(g.triggers.indexOf(t), 1),
      newTrigger: (name) => {
        const t = { getHandlerFunction: () => name, timeBased: () => t, everyMinutes: () => t, everyDays: () => t, atHour: () => t, create: () => g.triggers.push(t) }
        return t
      },
    },
    UrlFetchApp: {
      fetch(url, { method, payload }) {
        const body = payload && JSON.parse(payload)
        calls.push({ method, url, body, writes: method !== 'get' && !url.includes(':runQuery') })
        const [code, data] = g.fail?.(calls.at(-1), calls) ?? answer(method, url, body)
        return { getResponseCode: () => code, getContentText: () => (data === null ? '' : JSON.stringify(data)) }
      },
    },
  }
  Object.assign(g, new Function(...Object.keys(globals), SOURCE + '; return { run, runAll, install, removeAll, eventId }')(...Object.values(globals)))
  /** What people see: {calendar name: {people, events: [date title]}} */
  g.seen = () => Object.fromEntries(Object.values(calendars).map((c) => [c.summary, {
    people: Object.values(c.acl).filter((r) => r.role === 'reader').map((r) => r.scope.value).sort(),
    events: Object.values(c.events).filter((e) => e.status === 'confirmed').map((e) => `${e.start.date} ${e.summary}`).sort(),
  }]))
  let log = 1
  /** Changes the database the way the app does: with a History entry. */
  g.change = (path, data) => {
    const at = path.lastIndexOf('/')
    const list = (db[path.slice(0, at)] ??= {})
    if (data === null) delete list[path.slice(at + 1)]
    else list[path.slice(at + 1)] = { ...list[path.slice(at + 1)], ...data }
    db.log['l' + ++log] = { text: 'x' }
  }
  return g
}

const work = (more) => ({ unitId: 'u1', tradeId: 't1', step: '', contractorIds: [], done: false, deadline: null, ...more })
let g
beforeEach(() => {
  g = google({
    log: { l1: { text: 'x' } },
    members: {
      'boss@x.co': { name: 'Boss', role: 'admin', active: true },
      'mia@x.co': { name: 'Mia', role: 'manager', active: true },
      'all@x.co': { name: 'Al', role: 'everywhere', active: true },
    },
    contractors: { c1: { name: 'Ann' }, c2: { name: 'Bob' } },
    gmails: {
      'mia@x.co': { kind: 'person', gmail: 'mia@gmail.example' },
      'all@x.co': { kind: 'person', gmail: 'al@gmail.example' },
      c1: { kind: 'contractor', gmail: 'ann@gmail.example' },
      c2: { kind: 'contractor', gmail: 'bob@gmail.example' },
    },
    projects: { p1: { name: 'Sea', people: ['mia@x.co'] }, p2: { name: 'Hill', people: [] } },
    'projects/p1/units': { u1: { title: 'Villa 1' }, u2: { title: 'Villa 2' }, u3: { title: 'Villa 3' } },
    'projects/p1/trades': { t1: { name: 'Painting' }, t2: { name: 'Electric' } },
    'projects/p1/works': {
      w1: work({ contractorIds: ['c1'], deadline: '2027-01-10' }),
      w2: work({ tradeId: 't2', step: 'First fix', unitId: 'u3', contractorIds: ['c1', 'c2'], deadline: '2027-01-12' }),
      w3: work({ deadline: '2027-01-13', done: true }),
      w4: work({ contractorIds: ['c2'] }),
      w5: work({ unitId: 'gone', deadline: '2027-01-14' }),
    },
    'projects/p2/units': { u1: { title: 'House' } },
    'projects/p2/trades': { t1: { name: 'Tiles' } },
    'projects/p2/works': { w1: work({ contractorIds: ['c1'], deadline: '2027-02-01' }) },
  })
})
const ONE = '2027-01-10 Painting · Villa 1 · Sea'
const TWO = '2027-01-12 Electric – First fix · Villa 3 · Sea'
const HILL = '2027-02-01 Tiles · House · Hill'
const start = {
  'SCAS – Ann': { people: ['ann@gmail.example'], events: [ONE, TWO, HILL] },
  'SCAS – Bob': { people: ['bob@gmail.example'], events: [TWO] },
  'SCAS – Sea': { people: ['mia@gmail.example'], events: [ONE, TWO] },
}

describe('who receives what', () => {
  test('contractors get their works, the team gets the project, and no calendar is made for nobody', () => {
    g.run()
    expect(g.seen()).toEqual(start)
    expect(JSON.stringify(g.calendars[Object.keys(g.calendars).find((k) => g.calendars[k].summary === 'SCAS – Sea')].events)).not.toMatch(/Ann|Bob/)
  })
  test('an admin gets every project, unless switched off', () => {
    g.change('gmails/boss@x.co', { kind: 'person', gmail: 'boss@gmail.example' })
    g.run()
    expect(g.seen()['SCAS – Sea'].people).toEqual(['boss@gmail.example', 'mia@gmail.example'])
    expect(g.seen()['SCAS – Hill']).toEqual({ people: ['boss@gmail.example'], events: [HILL] })
    g.change('members/boss@x.co', { active: false })
    g.run()
    expect(g.seen()).toEqual(start)
  })
  test('the account that runs the script already has its calendars', () => {
    g.change('gmails/boss@x.co', { kind: 'person', gmail: OWNER })
    g.run()
    expect(g.seen()['SCAS – Hill']).toEqual({ people: [], events: [HILL] })
    expect(g.calls.some((c) => c.body?.scope?.value === OWNER)).toBe(false)
  })
  test('one address, written in two ways, is one person', () => {
    g.change('gmails/mia@x.co', { gmail: 'm.ia@gmail.com' })
    g.change('gmails/boss@x.co', { kind: 'person', gmail: 'MIA@gmail.com' })
    g.run()
    expect(g.seen()['SCAS – Sea'].people).toHaveLength(1)
    const before = g.calls.length
    g.runAll()
    expect(g.calls.slice(before).filter((c) => c.writes)).toEqual([])
  })
})

describe('what happens in the app happens in the calendar', () => {
  const W1 = 'projects/p1/works/w1'
  test.each([
    ['a deadline moves', (c) => c(W1, { deadline: '2027-03-03' }), (s) => {
      s['SCAS – Ann'].events = [TWO, HILL, ONE.replace('01-10', '03-03')]
      s['SCAS – Sea'].events = [TWO, ONE.replace('01-10', '03-03')]
    }],
    ['a work is done', (c) => c(W1, { done: true }), (s) => { s['SCAS – Ann'].events = [TWO, HILL]; s['SCAS – Sea'].events = [TWO] }],
    ['a work is removed', (c) => c(W1, null), (s) => { s['SCAS – Ann'].events = [TWO, HILL]; s['SCAS – Sea'].events = [TWO] }],
    ['a date is cleared', (c) => c(W1, { deadline: null }), (s) => { s['SCAS – Ann'].events = [TWO, HILL]; s['SCAS – Sea'].events = [TWO] }],
    ['another contractor', (c) => c(W1, { contractorIds: ['c2'] }), (s) => { s['SCAS – Ann'].events = [TWO, HILL]; s['SCAS – Bob'].events = [ONE, TWO] }],
    ['taken off the project', (c) => c('projects/p1', { people: ['all@x.co'] }), (s) => { s['SCAS – Sea'].people = ['al@gmail.example'] }],
    ['nobody left on the project', (c) => c('projects/p1', { people: [] }), (s) => delete s['SCAS – Sea']],
    ['switched off', (c) => c('members/mia@x.co', { active: false }), (s) => delete s['SCAS – Sea']],
    ['an address is cleared', (c) => c('gmails/c1', null), (s) => delete s['SCAS – Ann']],
    ['an address changes', (c) => c('gmails/c1', { gmail: 'new@gmail.example' }), (s) => { s['SCAS – Ann'].people = ['new@gmail.example'] }],
    ['a project is deleted', (c) => c('projects/p1', null), (s) => { delete s['SCAS – Sea']; s['SCAS – Ann'].events = [HILL]; s['SCAS – Bob'].events = [] }],
    ['a contractor is renamed', (c) => c('contractors/c1', { name: 'Anna' }), (s) => { s['SCAS – Anna'] = s['SCAS – Ann']; delete s['SCAS – Ann'] }],
  ])('%s', (_, change, expected) => {
    g.run()
    change(g.change)
    g.run()
    const wanted = structuredClone(start)
    expected(wanted)
    expect(g.seen()).toEqual(wanted)
  })
  test.each([[false], [true]])('a reopened work comes back (Google no longer lists the deleted event: %s)', (old) => {
    g.run()
    g.change(W1, { done: true })
    g.run()
    for (const c of Object.values(g.calendars)) for (const e of Object.values(c.events)) e.old = old
    g.change(W1, { done: false })
    g.run()
    expect(g.seen()).toEqual(start)
  })
  test('a calendar deleted by hand is made again', () => {
    g.run()
    delete g.calendars[Object.keys(g.calendars)[0]]
    g.runAll()
    expect(g.seen()).toEqual(start)
  })
})

describe('when something goes wrong', () => {
  test('nothing new in History: one question and no more; the nightly check looks anyway', () => {
    g.run()
    g.calls.length = 0
    g.run()
    expect(g.calls).toHaveLength(1)
    g.runAll()
    expect(g.calls.length).toBeGreaterThan(5)
    expect(g.calls.filter((c) => c.writes)).toEqual([])
  })
  test.each([500, 403, 404])('a read that fails (%s) changes nothing, whichever it is', (code) => {
    g.run()
    g.change('projects/p1/works/w1', { done: true })
    g.calls.length = 0
    g.run()
    const reads = g.calls.filter((c) => c.url.includes('firestore')).length
    for (let bad = 0; bad < reads; bad++) {
      g.change('projects/p1/works/w1', { done: false })
      let n = 0
      g.calls.length = 0
      g.fail = (c) => (c.url.includes('firestore') && n++ === bad ? [code, {}] : null)
      expect(() => g.run()).toThrow()
      expect(g.calls.filter((c) => c.writes)).toEqual([])
      g.fail = null
    }
    g.run()
    expect(g.seen()).toEqual(start)
  })
  test('an empty answer for people is taken as a fault, not as "share with nobody"', () => {
    g.run()
    g.db.members = {}
    g.change('projects/p1', {})
    expect(() => g.run()).toThrow()
    expect(g.seen()).toEqual(start)
  })
  test('stopped after any write, the next run finishes, with nothing twice', () => {
    g.run()
    const writes = g.calls.filter((c) => c.writes).length
    for (let stop = 1; stop < writes; stop++) {
      const fresh = google(structuredClone(g.db))
      let n = 0
      fresh.fail = (c) => { if (c.writes && n++ === stop) throw new Error('stopped') }
      expect(() => fresh.run()).toThrow('stopped')
      fresh.fail = null
      fresh.run()
      expect(fresh.seen()).toEqual(start)
      expect(Object.keys(fresh.calendars)).toHaveLength(3)
    }
  })
  test('near the time limit it stops, also at night, and the next run goes on', () => {
    vi.useFakeTimers()
    for (const name of ['run', 'runAll']) {
      const fresh = google(structuredClone(g.db))
      fresh.fail = (c) => void (c.writes && vi.advanceTimersByTime(100_000))
      fresh[name]()
      expect(fresh.seen()).not.toEqual(start)
      for (let i = 0; i < 12; i++) fresh.run()
      expect(fresh.seen()).toEqual(start)
    }
    vi.useRealTimers()
  })
  test('at Google’s limit it waits an hour and goes on', () => {
    vi.useFakeTimers()
    g.fail = (c) => (c.writes && c.url.includes('/acl') ? [403, { error: { errors: [{ reason: 'quotaExceeded' }] } }] : null)
    g.run()
    g.fail = null
    g.calls.length = 0
    g.run()
    expect(g.calls).toEqual([])
    vi.advanceTimersByTime(3_600_001)
    g.run()
    expect(g.seen()).toEqual(start)
    vi.useRealTimers()
  })
  test('one address Google refuses does not hold up the others, and is reported once', () => {
    g.change('gmails/c1', { gmail: 'bad@gmail.example' })
    expect(() => g.run()).toThrow(/Ann/)
    expect(g.seen()).toEqual({ ...start, 'SCAS – Ann': { ...start['SCAS – Ann'], people: [] } })
    expect(() => g.run()).not.toThrow()
  })
  test('it leaves most of the free daily reads to the app', () => {
    vi.useFakeTimers({ now: new Date('2027-01-01T10:00:00Z') })
    g.run()
    g.props.reads = JSON.stringify({ day: '2027-01-01', count: 20_000 })
    g.change('projects/p1/works/w1', { done: true })
    g.calls.length = 0
    g.run()
    expect(g.calls).toEqual([])
    vi.setSystemTime(new Date('2027-01-02T10:00:00Z'))
    g.run()
    expect(g.seen()['SCAS – Sea'].events).toEqual([TWO])
    vi.useRealTimers()
  })
  test('a date that is no date is left out, and the rest goes on', () => {
    g.db['projects/p1/works'].w6 = work({ deadline: 'soon' })
    g.db['projects/p1/works'].w7 = work({ deadline: '2027-19-40' })
    g.run()
    expect(g.seen()).toEqual(start)
  })
  test('two runs at once: the second does nothing', () => {
    g.locked = true
    g.run()
    expect(g.calls).toEqual([])
  })
  test('it never touches a calendar it did not make', () => {
    g.calendars.mine = { summary: 'SCAS – Ann', acl: {}, events: {} }
    g.run()
    g.removeAll()
    expect(Object.keys(g.calendars)).toEqual(['mine'])
    expect(g.calls.some((c) => c.url.includes('calendars/mine') || c.url.includes('calendarList'))).toBe(false)
  })
  test('install twice gives two timers; removeAll stops them and forgets everything', () => {
    g.install()
    g.install()
    expect(g.triggers.map((t) => t.getHandlerFunction()).sort()).toEqual(['run', 'runAll'])
    g.removeAll()
    expect(g.triggers).toEqual([])
    expect(g.props).toEqual({})
    expect(g.calendars).toEqual({})
  })
})
test('different works never share an event', () => {
  expect(g.eventId('p1', 'w11')).not.toBe(g.eventId('p11', 'w1'))
  expect(g.eventId('aZ', 'é9')).toMatch(/^[a-v0-9]{5,}$/)
})
