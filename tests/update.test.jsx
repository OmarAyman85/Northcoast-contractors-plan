import { expect, test, vi } from 'vitest'
import { registerSW } from 'virtual:pwa-register'
import Update from '../src/ui/Update.jsx'
import { show } from './helpers.jsx'

vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn() }))

test('a new version waits until the person taps Refresh', () => {
  const reload = vi.fn()
  registerSW.mockReturnValue(reload)
  const { toast } = show(<Update />, undefined, { state: 'ready' })
  expect(toast).not.toHaveBeenCalled()
  registerSW.mock.lastCall[0].onNeedRefresh()
  expect(reload).not.toHaveBeenCalled()
  const [text, action] = toast.mock.calls[0]
  expect([text, action.label]).toEqual(['The app has been improved', 'Refresh'])
  action.run()
  expect(reload).toHaveBeenCalledWith(true)
})

test.each([['', true], ['ann@', false]])('on the sign-in page with "%s" typed, updates by itself: %s', (typed, itself) => {
  const reload = vi.fn()
  registerSW.mockReturnValue(reload)
  const { toast } = show(<><Update /><input defaultValue={typed} /></>, undefined, { state: 'signedOut' })
  registerSW.mock.lastCall[0].onNeedRefresh()
  expect(reload).toHaveBeenCalledTimes(itself ? 1 : 0)
  expect(toast).toHaveBeenCalledTimes(itself ? 0 : 1)
})
