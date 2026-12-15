// @vitest-environment node
import { expect, test } from 'vitest'
import { deadlineChange } from '../src/data/actions.js'

test.each([
  ['later counts as postponed', '2026-12-10', 1, '2026-12-12', 2],
  ['earlier does not', '2026-12-10', 1, '2026-12-08', 1],
  ['the first deadline does not', null, 0, '2026-12-12', 0],
  ['clearing it does not', '2026-12-10', 1, null, 1],
])('%s', (_, deadline, postponed, next, expected) => {
  expect(deadlineChange({ deadline, postponed }, next)).toEqual({ deadline: next, postponed: expected })
})
