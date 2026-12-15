import { screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import Menu from '../src/popups/Menu.jsx'
import { download } from '../src/ui/download.js'
import { makeData, show } from './helpers.jsx'

vi.mock('../src/ui/download.js', () => ({ download: vi.fn() }))
beforeEach(() => void download.mockReset())
const tap = (user) => user.click(screen.getByRole('button', { name: 'Add deadlines to my calendar' }))

test('exports the project’s deadlines as a calendar file', async () => {
  const data = makeData()
  data.works.p[4].deadline = '2026-12-20'
  const { user } = show(<Menu section="project" projectId="p" onClose={() => {}} />, data)
  await tap(user)
  expect(download).toHaveBeenCalledWith('Alpha deadlines.ics', 'text/calendar', expect.stringContaining('SUMMARY:Painting · Unit 2A'))
})
test('says so when there is nothing to export', async () => {
  const { user, toast } = show(<Menu section="project" projectId="p" onClose={() => {}} />)
  await tap(user)
  expect(download).not.toHaveBeenCalled()
  expect(toast).toHaveBeenCalledWith('No unfinished work has a deadline yet')
})
