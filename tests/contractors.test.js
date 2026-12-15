import { expect, test } from 'vitest'
import { groupByContractor, mainContractor } from '../src/logic/contractors.js'

const contractors = [{ id: 'c1', name: 'Zed' }, { id: 'c2', name: 'Ann' }]
const row = (...lists) => ({ steps: lists.map((contractorIds) => ({ contractorIds })) })

test('the main contractor has the most steps', () => {
  expect(mainContractor([row(['c1'], ['c1']), row(['c2'])], contractors)).toBe('c1')
})
test('a tie goes to the first name alphabetically', () => {
  expect(mainContractor([row(['c1'], ['c2'])], contractors)).toBe('c2')
  expect(mainContractor([row([])], contractors)).toBe(null)
})
test('groups works by contractor, then category, then unit', () => {
  const units = [{ id: 'u1', label: '1A' }, { id: 'u2', label: '2A' }]
  const trades = [{ id: 't', name: 'Plastering', order: 0 }]
  const w = (unitId, done, ids) => ({ unitId, tradeId: 't', done, contractorIds: ids })
  const got = groupByContractor([w('u1', true, ['c1', 'c2']), w('u1', false, ['c1']), w('u2', true, ['c1'])], trades, units, contractors)
  expect(got.map((g) => g.contractor.name)).toEqual(['Ann', 'Zed'])
  expect(got[1]).toMatchObject({ pending: 1, total: 3 })
  expect(got[1].jobs[0].trade.name).toBe('Plastering')
  expect(got[1].jobs[0].units.map((u) => [u.unit.label, u.done])).toEqual([['1A', false], ['2A', true]])
})
