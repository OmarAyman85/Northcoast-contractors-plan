import { expect, test } from 'vitest'
import { toIcs } from '../src/logic/ics.js'
import { work } from './helpers.jsx'

const project = { id: 'p', name: 'Al\\pha' }
const units = [{ id: 'u', title: 'BL1; A' }]
const trades = [{ id: 't', name: 'Plaster, walls' }]
const contractors = [{ id: 'c', name: 'Ann\nLee' }]
const make = (works) => toIcs(project, works, trades, units, contractors)
const unfold = (text) => text.replaceAll('\r\n ', '')

test('one all-day event for each unfinished work with a deadline', () => {
  const text = unfold(make([
    work('u', 't', { id: 'w1', step: 'Final', deadline: '2026-12-31', contractorIds: ['c'] }),
    work('u', 't', { deadline: '2026-12-31', done: true }),
    work('u', 't'),
  ]))
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1)
  expect(text).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n')
  expect(text).toContain('SUMMARY:Plaster\\, walls – Final · BL1\\; A\r\n')
  expect(text).toContain('DESCRIPTION:Al\\\\pha\\nContractor: Ann\\nLee\r\n')
  expect(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
  expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true)
})
test('keeps the same identity on every export, so calendars update instead of duplicating', () => {
  const uid = (w) => unfold(make([w])).match(/UID:(.*)\r\n/)[1]
  const w = work('u', 't', { id: 'w1', deadline: '2026-12-31' })
  expect(uid(w)).toBe(uid({ ...w, deadline: '2027-02-02' }))
})
test('no line is longer than 75 bytes, even in Arabic', () => {
  const name = 'تشطيب الحوائط الداخلية والخارجية للمبنى بالكامل مع الدهانات النهائية'
  const text = toIcs(project, [work('u', 't', { deadline: '2026-12-31' })], [{ id: 't', name }], units, [])
  for (const line of text.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  expect(unfold(text)).toContain(name)
})
