import { expect, test, vi } from 'vitest'
import { carryConfirmation } from '../src/data/session.jsx'

const user = (claims) => ({ getIdTokenResult: vi.fn(async () => ({ claims })), getIdToken: vi.fn(async () => 'new') })

test('someone who just confirmed gets a token that says so, or the rules would refuse them', async () => {
  const u = user({ email_verified: false })
  await carryConfirmation(u)
  expect(u.getIdToken).toHaveBeenCalledWith(true)
})
test('a token that already says so is kept', async () => {
  const u = user({ email_verified: true })
  await carryConfirmation(u)
  expect(u.getIdToken).not.toHaveBeenCalled()
})
test('no connection does not stop the app from opening', async () => {
  await expect(carryConfirmation({ getIdTokenResult: async () => { throw new Error('offline') } })).resolves.toBeUndefined()
})
