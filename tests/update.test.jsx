import { expect, test, vi } from 'vitest'
import { registerSW } from 'virtual:pwa-register'
import Update from '../src/ui/Update.jsx'
import { show } from './helpers.jsx'

vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn() }))

test('a new version waits until the person taps Reload', () => {
  const reload = vi.fn()
  registerSW.mockReturnValue(reload)
  const { toast } = show(<Update />)
  expect(toast).not.toHaveBeenCalled()
  registerSW.mock.calls[0][0].onNeedRefresh()
  expect(reload).not.toHaveBeenCalled()
  const [text, action] = toast.mock.calls[0]
  expect([text, action.label]).toEqual(['New version ready', 'Reload'])
  action.run()
  expect(reload).toHaveBeenCalledWith(true)
})
