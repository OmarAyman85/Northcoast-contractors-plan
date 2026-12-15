import { afterEach, expect, test, vi } from 'vitest'
import { whileOnline } from '../src/data/online.js'

afterEach(() => void vi.restoreAllMocks())
const forever = () => new Promise(() => {})

test('passes the result on', async () => {
  expect(await whileOnline(async () => 7)).toBe(7)
})
test('does not even start without a connection', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  const send = vi.fn(forever)
  await expect(whileOnline(send)).rejects.toThrow('offline')
  expect(send).not.toHaveBeenCalled()
})
test('stops waiting when the connection drops or nothing is heard for too long', async () => {
  const waiting = whileOnline(forever)
  dispatchEvent(new Event('offline'))
  await expect(waiting).rejects.toThrow('offline')
  await expect(whileOnline(forever, 20)).rejects.toThrow('offline')
})
