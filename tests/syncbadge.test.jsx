import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import SyncBadge from '../src/ui/SyncBadge.jsx'

test.each([
  [true, false, 'Synced'],
  [true, true, 'Saving…'],
  [null, false, 'Connecting…'],
  [false, true, 'Offline, changes saved on this device'],
  [false, false, 'Offline'],
])('online %s, waiting %s shows "%s"', (online, waiting, text) => {
  render(<SyncBadge online={online} waiting={waiting} />)
  expect(screen.getByRole('status')).toHaveTextContent(new RegExp(`^${text}$`))
})
