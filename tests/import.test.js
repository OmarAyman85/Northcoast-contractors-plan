// @vitest-environment node
import { expect, test } from 'vitest'
import { convert } from '../scripts/import-old.mjs'

const trade = (n, w, d = false, note = '') => ({ n, w, d, note })
const old = {
  a: {
    name: 'A', sub: 'about', vw: 620, vh: 900, uw: 'entrance',
    units: {
      '1A': {
        b: '1', title: 'BL1 · A', rect: [1, 2, 3, 4], mock: false,
        trades: [
          trade('Block Works', 'Ann & Bob', true), trade('electric first fix', 'ann', true, 'only ground'),
          trade('plumbing water Supply&ac drain', ''), trade('plaster first fix', 'Bob', true),
          trade('final plaster ceiling', 'Cat', true), trade('final plasterwalls', 'Dan'),
        ],
      },
    },
  },
  b: { name: 'B', sub: '', vw: 10, vh: 10, uw: 'villa', units: { V1: { b: '', title: 'V1', rect: [0, 0, 1, 1], mock: true, trades: [trade('Plumbing', 'Ann')] } } },
}
const { docs } = convert(old, { a: { plan: 'data:a', cover: 'data:c' }, b: { plan: 'data:b' } })
const under = (prefix) => docs.filter((d) => d.path.startsWith(prefix)).map((d) => d.data)
const names = Object.fromEntries(docs.filter((d) => d.path.startsWith('contractors/')).map((d) => [d.path.slice(12), d.data.name]))
const list = (p) => {
  const trades = Object.fromEntries(docs.filter((d) => d.path.startsWith(`projects/${p}/trades/`)).map((d) => [d.path.split('/').pop(), d.data.name]))
  return under(`projects/${p}/works/`).map((w) => [trades[w.tradeId], w.step, w.contractorIds.map((c) => names[c]).join('+'), w.done])
}

test('splits two names and joins names that differ only in capitals', () => {
  expect(Object.values(names)).toEqual(['Ann', 'Bob', 'Cat', 'Dan'])
})
test('old works become categories with steps, each with its own contractor', () => {
  expect(list('a')).toEqual([
    ['Block works', '', 'Ann+Bob', true],
    ['Electric', 'First fix', 'Ann', true], ['Electric', 'Second fix', '', false], ['Electric', 'Final fix', '', false],
    ['Plumbing', 'First fix', '', false], ['Plumbing', 'Final fix', '', false],
    ['Plastering', 'First fix', 'Bob', true], ['Plastering', 'Final ceiling', 'Cat', true], ['Plastering', 'Final walls', 'Dan', false],
  ])
})
test('other works stay as they are, without steps', () => {
  expect(list('b')).toEqual([['Plumbing', '', 'Ann', false]])
})
test('weights start at 1, dates are empty, notes are kept', () => {
  expect(under('projects/a/trades/').map((t) => t.weight)).toEqual([1, 1, 1, 1])
  const works = under('projects/a/works/')
  expect(works.every((w) => w.deadline === null && w.start === null && w.postponed === 0)).toBe(true)
  expect(works[1].note).toBe('only ground')
})
test('keeps the project, its units and pictures', () => {
  expect(docs.find((d) => d.path === 'projects/a').data).toEqual({
    name: 'A', description: 'about', unitWord: 'entrance', planWidth: 620, planHeight: 900, managers: [], supervisors: [],
  })
  expect(under('projects/a/units/')[0]).toEqual({ label: '1A', building: '1', title: 'BL1 · A', rect: { x: 1, y: 2, w: 3, h: 4 }, mock: false, pm: [], sup: [] })
  expect(docs.filter((d) => d.path.includes('/images/')).map((d) => d.path)).toEqual(['projects/a/images/plan', 'projects/a/images/cover', 'projects/b/images/plan'])
})
