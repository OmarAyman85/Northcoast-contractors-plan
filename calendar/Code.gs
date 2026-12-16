/**
 * Puts every deadline in Google Calendar: one calendar per contractor, one per project.
 * Runs in the Google account that owns the Firebase project. Setup: docs/calendar-setup.md
 * It only touches calendars it made, whose IDs it keeps in the script's own properties.
 */
const FIREBASE_PROJECT = '' // the project ID, from Firebase → Project settings

const CALENDARS = 'https://www.googleapis.com/calendar/v3/calendars'
const MAX_RUN = 5 * 60 * 1000 // Google stops a run after 6 minutes
const MAX_READS = 20000 // a day. The app shares the free 50,000 with this script
const HOUR = 60 * 60 * 1000
const STOP = new Error('Stopped. The next run goes on')

// ---- What each calendar should contain

/** Google allows only a-v and 0-9 here. The same work always gives the same ID, so nothing is added twice. */
const eventId = (...ids) => ids.map((id) => [...id].map((c) => c.codePointAt(0).toString(16)).join('h')).join('g')

/** Gmail ignores capitals and dots. */
function sameAddress(text) {
  const [name, host] = text.toLowerCase().split('@')
  return /^(gmail|googlemail)\.com$/.test(host) ? name.replace(/\./g, '') + '@gmail.com' : name + '@' + host
}

const isDay = (text) => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text))

/** [{key, name, gmails, events: {id: {date, title}}}]. A calendar nobody receives is left out. */
function wanted({ projects, members, contractors, gmails, units, trades, works }) {
  const gmailOf = (kind, id) => gmails.filter((g) => g.kind === kind && g.id === id).map((g) => g.gmail)
  const list = []
  const add = (key, name, addresses) => {
    const calendar = { key, name: 'SCAS – ' + name, gmails: [...new Map(addresses.map((a) => [sameAddress(a), a])).values()], events: {} }
    if (addresses.length) list.push(calendar)
    return calendar
  }
  const ofContractor = new Map(contractors.map((c) => [c.id, add('c:' + c.id, c.name, gmailOf('contractor', c.id))]))
  for (const p of projects) {
    const team = members.filter((m) => m.active === true && (m.role === 'admin' || (p.people || []).includes(m.id)))
    const ofProject = add('p:' + p.id, p.name, team.flatMap((m) => gmailOf('person', m.id)))
    for (const w of works[p.id]) {
      const unit = units[p.id].find((u) => u.id === w.unitId)
      if (w.done || !isDay(w.deadline) || !unit) continue
      const trade = trades[p.id].find((t) => t.id === w.tradeId)
      const title = `${trade ? trade.name : 'Work'}${w.step ? ' – ' + w.step : ''} · ${unit.title} · ${p.name}`
      for (const calendar of [ofProject, ...w.contractorIds.map((id) => ofContractor.get(id))]) {
        if (calendar) calendar.events[eventId(p.id, w.id)] = { date: w.deadline, title }
      }
    }
  }
  return list
}

/**
 * The steps from what a calendar is to what it should be.
 * have: {name, readers: {address: rule ID}, owners: [address], events: {id: {date, title, gone}}}
 * Taking access away comes first, giving it last, when the calendar is complete.
 */
function differences(want, have) {
  const steps = []
  const readers = new Map(Object.keys(have.readers).map((a) => [sameAddress(a), have.readers[a]]))
  const wantedPeople = want.gmails.map(sameAddress)
  for (const [address, rule] of readers) if (!wantedPeople.includes(address)) steps.push({ do: 'unshare', rule })
  if (want.name !== have.name) steps.push({ do: 'rename', name: want.name })
  for (const id of Object.keys(have.events)) if (!have.events[id].gone && !want.events[id]) steps.push({ do: 'remove', id })
  for (const id of Object.keys(want.events)) {
    const { date, title } = want.events[id]
    const now = have.events[id]
    if (!now || now.gone || now.date !== date || now.title !== title) steps.push({ do: 'put', id, date, title, known: Boolean(now) })
  }
  const owners = have.owners.map(sameAddress)
  for (const gmail of want.gmails) if (!readers.has(sameAddress(gmail)) && !owners.includes(sameAddress(gmail))) steps.push({ do: 'share', gmail })
  return steps
}

// ---- Reading and writing

const saved = () => PropertiesService.getScriptProperties()

function request(method, url, body, headers) {
  for (let wait = 1000; ; wait *= 2) {
    const answer = UrlFetchApp.fetch(url, {
      method, contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), ...headers },
      ...(body && { payload: JSON.stringify(body) }),
    })
    const code = answer.getResponseCode()
    const text = answer.getContentText()
    if (code < 300) return { code, data: text ? JSON.parse(text) : null }
    const limit = code === 429 || (code === 403 && /rateLimitExceeded|quotaExceeded|usageLimits/i.test(text))
    if (!limit) return { code, text }
    if (wait > 4000) {
      saved().setProperty('waitUntil', Date.now() + HOUR)
      console.warn('Google’s limit is reached. Going on in an hour.')
      throw STOP
    }
    Utilities.sleep(wait)
  }
}

/** Anything but a good answer stops the run: it must never look like an empty list. */
function must(answer, what) {
  if (answer.data === undefined) throw new Error(`${what}: ${answer.code} ${String(answer.text).slice(0, 300)}`)
  return answer.data
}

function pages(url, key, what, headers) {
  const list = []
  let token = ''
  do {
    const data = must(request('get', url + (token && '&pageToken=' + encodeURIComponent(token)), null, headers), what)
    list.push(...(data[key] || []))
    token = data.nextPageToken || ''
  } while (token)
  return list
}

function plain(v) {
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(plain)
  if ('nullValue' in v) return null
  return Object.values(v)[0]
}
const toItem = (d) => ({
  id: d.name.slice(d.name.lastIndexOf('/') + 1),
  ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, plain(v)])),
})

const documents = () => `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents`
const asProject = () => ({ 'x-goog-user-project': FIREBASE_PROJECT })

function countReads(n) {
  const day = new Date().toISOString().slice(0, 10)
  const old = JSON.parse(saved().getProperty('reads') || '{}')
  const count = (old.day === day ? old.count : 0) + n
  saved().setProperty('reads', JSON.stringify({ day, count }))
  return count
}

function readList(path, fields) {
  const mask = fields.map((f) => '&mask.fieldPaths=' + f).join('')
  const list = pages(`${documents()}/${path}?pageSize=300${mask}`, 'documents', 'Reading ' + path, asProject()).map(toItem)
  countReads(list.length + 1)
  return list
}

function query(parent, structuredQuery) {
  const answer = must(request('post', `${documents()}${parent}:runQuery`, { structuredQuery }, asProject()), 'Reading ' + structuredQuery.from[0].collectionId)
  if (!Array.isArray(answer) || answer.some((a) => a.error)) throw new Error('Reading failed halfway')
  const list = answer.filter((a) => a.document).map((a) => toItem(a.document))
  countReads(list.length + 1)
  return list
}

const newestEntry = () => {
  const [entry] = query('', { from: [{ collectionId: 'log' }], orderBy: [{ field: { fieldPath: 'at' }, direction: 'DESCENDING' }], limit: 1, select: { fields: [{ fieldPath: '__name__' }] } })
  return entry ? entry.id : 'none'
}

function readApp() {
  const data = {
    projects: readList('projects', ['name', 'people']),
    members: readList('members', ['role', 'active']),
    contractors: readList('contractors', ['name']),
    gmails: readList('gmails', ['kind', 'gmail']),
    units: {}, trades: {}, works: {},
  }
  if (!data.members.length) throw new Error('No people in the database. There is always one, so this answer is not used')
  for (const { id } of data.projects) {
    const path = 'projects/' + encodeURIComponent(id)
    data.works[id] = query('/' + path, {
      from: [{ collectionId: 'works' }],
      where: { fieldFilter: { field: { fieldPath: 'deadline' }, op: 'GREATER_THAN', value: { stringValue: '' } } },
      select: { fields: ['unitId', 'tradeId', 'step', 'contractorIds', 'done', 'deadline'].map((fieldPath) => ({ fieldPath })) },
    })
    const open = data.works[id].some((w) => !w.done)
    data.units[id] = open ? readList(path + '/units', ['title']) : []
    data.trades[id] = open ? readList(path + '/trades', ['name']) : []
  }
  return data
}

const calendarUrl = (id, rest = '') => `${CALENDARS}/${encodeURIComponent(id)}${rest}`

/** null when the calendar is no longer there */
function readCalendar(id) {
  const calendar = request('get', calendarUrl(id))
  if (calendar.code === 404 || calendar.code === 410) return null
  const rules = pages(calendarUrl(id, '/acl?maxResults=250'), 'items', 'Reading who has a calendar').filter((r) => r.scope.type === 'user')
  const events = pages(calendarUrl(id, '/events?maxResults=2500&showDeleted=true'), 'items', 'Reading a calendar')
  return {
    name: must(calendar, 'Reading a calendar').summary,
    readers: Object.fromEntries(rules.filter((r) => r.role === 'reader').map((r) => [r.scope.value, r.id])),
    owners: rules.filter((r) => r.role !== 'reader').map((r) => r.scope.value),
    events: Object.fromEntries(events.map((e) => [e.id, { date: e.start && e.start.date, title: e.summary, gone: e.status === 'cancelled' }])),
  }
}

function apply(id, step) {
  if (step.do === 'rename') return request('patch', calendarUrl(id), { summary: step.name })
  if (step.do === 'unshare') return request('delete', calendarUrl(id, '/acl/' + encodeURIComponent(step.rule)))
  if (step.do === 'share') return request('post', calendarUrl(id, '/acl?sendNotifications=true'), { role: 'reader', scope: { type: 'user', value: step.gmail } })
  if (step.do === 'remove') return request('delete', calendarUrl(id, '/events/' + step.id))
  const next = new Date(Date.parse(step.date) + 24 * HOUR).toISOString().slice(0, 10)
  const event = { summary: step.title, start: { date: step.date }, end: { date: next }, transparency: 'transparent', status: 'confirmed' }
  const added = step.known ? null : request('post', calendarUrl(id, '/events'), { id: step.id, ...event })
  // Google remembers a deleted event, so it is brought back instead
  return added && added.code !== 409 ? added : request('put', calendarUrl(id, '/events/' + step.id), event)
}

function removeCalendar(key, id) {
  const { code, text } = request('delete', calendarUrl(id))
  if (code >= 300 && code !== 404 && code !== 410) throw new Error(`Deleting a calendar: ${code} ${text}`)
  saved().deleteProperty(key)
}

function update(everything) {
  if (!FIREBASE_PROJECT) throw new Error('Fill in FIREBASE_PROJECT first')
  const lock = LockService.getScriptLock()
  if (!lock.tryLock(0)) return
  const end = Date.now() + MAX_RUN
  const inTime = () => {
    if (Date.now() > end) throw STOP
  }
  try {
    if (Date.now() < Number(saved().getProperty('waitUntil') || 0) || countReads(0) >= MAX_READS) return
    const entry = newestEntry()
    if (!everything && entry === saved().getProperty('entry')) return
    saved().deleteProperty('entry') // until all is done, so a run that stops is followed by one that goes on
    const list = wanted(readApp())
    const refused = []
    const made = saved().getProperties()
    for (const key of Object.keys(made)) {
      if (!/^[cp]:/.test(key) || list.some((c) => c.key === key)) continue
      inTime()
      removeCalendar(key, made[key])
    }
    for (const want of list) {
      inTime()
      let id = made[want.key]
      let have = id ? readCalendar(id) : null
      if (!have) {
        id = must(request('post', CALENDARS, { summary: want.name }), 'Making a calendar').id
        saved().setProperty(want.key, id)
        have = readCalendar(id)
        if (!have) throw new Error('The new calendar is not ready yet')
      }
      for (const step of differences(want, have)) {
        inTime()
        const { code, text } = apply(id, step)
        const goneAlready = /^(remove|unshare)$/.test(step.do) && (code === 404 || code === 410)
        if (code >= 500) throw new Error(`Google: ${code} ${text}`)
        if (code >= 300 && !goneAlready) refused.push(`${want.name}, ${step.do}: ${code} ${String(text).slice(0, 200)}`)
      }
    }
    saved().setProperty('entry', entry)
    // thrown, so that Google tells the owner; tried again each night and after the next change
    if (refused.length) throw new Error('Google refused: ' + refused.join('\n'))
  } catch (e) {
    if (e !== STOP) throw e
  } finally {
    lock.releaseLock()
  }
}

// ---- What to run

/** Every 15 minutes: does nothing when nothing changed in the app. */
function run() {
  update(false)
}

/** Every night: checks everything, also what was changed in Google Calendar by hand. */
function runAll() {
  update(true)
}

function removeTimers() {
  for (const t of ScriptApp.getProjectTriggers()) if (['run', 'runAll'].includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t)
}

/** Run once, by hand. */
function install() {
  if (!FIREBASE_PROJECT) throw new Error('Fill in FIREBASE_PROJECT first')
  removeTimers()
  ScriptApp.newTrigger('run').timeBased().everyMinutes(15).create()
  ScriptApp.newTrigger('runAll').timeBased().everyDays(1).atHour(3).create()
  console.log('Installed. Choose "run" and press Run to fill the calendars now.')
}

/** Stops everything and deletes every calendar this script made. */
function removeAll() {
  removeTimers()
  const all = saved().getProperties()
  for (const key of Object.keys(all)) /^[cp]:/.test(key) ? removeCalendar(key, all[key]) : saved().deleteProperty(key)
}
