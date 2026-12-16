import { expect, test } from 'vitest'
import { hasIr } from '../src/logic/progress.js'

test.each([
  ['Electric', 'First fix', true], ['Electrical', 'First fix', true], ['ELECTRIC', ' first FIX ', true],
  ['Plumbing', 'First fix', false], ['Electric', 'Second fix', false], ['Electric', '', false], [undefined, 'First fix', false],
])('%s – %s has IR ticks: %s', (trade, step, expected) => expect(hasIr(trade, step)).toBe(expected))
