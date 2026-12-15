import { expect, test } from 'vitest'
import { fitImage, MAX_CHARS } from '../src/logic/image.js'

// a pretend encoder: the result grows with the area and the quality
const encoder = (bytesPerPixel) => {
  const calls = []
  return { calls, encode: (w, h, q) => (calls.push([w, q]), 'x'.repeat(Math.round(w * h * q * bytesPerPixel))) }
}
test('limits the width to 1000 and never enlarges', () => {
  expect(fitImage(4000, 2000, encoder(0.1).encode)).toMatchObject({ width: 1000, height: 500 })
  expect(fitImage(300, 200, encoder(0.1).encode)).toMatchObject({ width: 300, height: 200 })
})
test('lowers the quality first, then the width, until it fits', () => {
  const { calls, encode } = encoder(3)
  const got = fitImage(1000, 1000, encode)
  expect(got.data.length).toBeLessThanOrEqual(MAX_CHARS)
  expect(calls[1][0]).toBe(1000)
  expect(calls[1][1]).toBeLessThan(calls[0][1])
  expect(got.width).toBeLessThan(1000)
})
