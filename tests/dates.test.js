import { expect, test } from 'vitest'
import { daysLeft, dueStatus, todayIso } from '../src/logic/dates.js'

const today = '2026-12-15'
const due = (deadline, done = false) => dueStatus({ done, deadline }, today)

test('today is the local calendar day', () => {
  expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  expect(todayIso(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05')
})
test('counts days across a year end', () => {
  expect(daysLeft('2027-01-01', '2026-12-31')).toBe(1)
  expect(daysLeft('2026-12-12', today)).toBe(-3)
})
test('late from the day after the deadline', () => {
  expect(due('2026-12-14')).toBe('late')
})
test('due soon from today up to 3 days ahead', () => {
  expect(due('2026-12-15')).toBe('soon')
  expect(due('2026-12-18')).toBe('soon')
  expect(due('2026-12-19')).toBe(null)
})
test('finished work and work without a deadline are never due', () => {
  expect(due('2026-12-01', true)).toBe(null)
  expect(due(null)).toBe(null)
})
