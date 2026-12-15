import { screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import Restore from '../src/popups/Restore.jsx'
import { encodeDocs } from '../src/logic/backup.js'
import { restoreAll } from '../src/data/backupIo.js'
import { show } from './helpers.jsx'

vi.mock('../src/data/backupIo.js', () => ({ restoreAll: vi.fn() }))
beforeEach(() => void restoreAll.mockReset())
const choose = (user, text) => user.upload(screen.getByLabelText('Backup file'), new File([text], 'b.json', { type: 'application/json' }))
const good = JSON.stringify({ ...encodeDocs([{ path: 'contractors/c', data: { name: 'Ann' } }]), exportedAt: '2026-12-15T10:00:00.000Z' })

test('a damaged file is refused and nothing can be restored', async () => {
  const { user } = show(<Restore onClose={() => {}} />)
  await choose(user, good.slice(0, 40))
  expect(await screen.findByRole('alert')).toHaveTextContent(/damaged/)
  expect(screen.queryByRole('button', { name: /Restore/ })).toBeNull()
})
test('shows what is in the file, then restores after two taps', async () => {
  restoreAll.mockResolvedValue({ written: 1, skipped: 0 })
  const { user } = show(<Restore onClose={() => {}} />)
  await choose(user, good)
  expect(await screen.findByText(/1 items/)).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Restore' }))
  expect(restoreAll).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Tap again to restore' }))
  expect(restoreAll.mock.calls[0][2]).toBe('me@example.com')
  expect(await screen.findByText(/Done. 1 items restored/)).toBeVisible()
})
test('a lost connection says it can be run again', async () => {
  restoreAll.mockRejectedValue(new Error('offline'))
  const { user } = show(<Restore onClose={() => {}} />)
  await choose(user, good)
  await user.click(await screen.findByRole('button', { name: 'Restore' }))
  await user.click(screen.getByRole('button', { name: 'Tap again to restore' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/run it again/)
})

test('cannot be closed while it is running', async () => {
  restoreAll.mockReturnValue(new Promise(() => {}))
  const onClose = vi.fn()
  const { user } = show(<Restore onClose={onClose} />)
  await choose(user, good)
  await user.click(await screen.findByRole('button', { name: 'Restore' }))
  await user.click(screen.getByRole('button', { name: 'Tap again to restore' }))
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.getByText(/Restoring 0 of 1/)).toBeVisible()
})
