// @vitest-environment node
import { expect, test } from 'vitest'
import { deadlineChange } from '../src/data/actions.js'
import { PROBLEM } from '../src/logic/progress.js'

test.each([
  ['later counts as postponed', '2026-12-10', 1, '2026-12-12', 2],
  ['earlier does not', '2026-12-10', 1, '2026-12-08', 1],
  ['the first deadline does not', null, 0, '2026-12-12', 0],
  ['clearing it starts the count again', '2026-12-10', 1, null, 0],
])('%s', (_, deadline, postponed, next, expected) => {
  expect(deadlineChange({ deadline, postponed }, next)).toEqual({ deadline: next, postponed: expected })
})
test('moving a deadline later three times makes a problem', () => {
  const first = { deadline: null, postponed: 0 }
  const counts = []
  ;['2026-12-10', '2026-12-12', '2026-12-14', '2026-12-13', '2026-12-16'].reduce((work, date) => {
    const next = deadlineChange(work, date)
    counts.push(next.postponed >= PROBLEM)
    return next
  }, first)
  expect(counts).toEqual([false, false, false, false, true])
})
