import { screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Home from '../src/screens/Home.jsx'
import Menu from '../src/popups/Menu.jsx'
import { makeData, show } from './helpers.jsx'

test('a project card shows weighted progress, units and late works', () => {
  const data = makeData()
  data.works.p[4].deadline = '2020-01-01'
  show(<Home />, data)
  const card = within(screen.getByRole('button', { name: /Alpha/ }))
  // 1A: (3 + 5×2/3) / 8 = 79%, 2A: 0%, average 40%
  expect(card.getByText('40% done')).toBeVisible()
  expect(card.getByText('2 villas')).toBeVisible()
  expect(card.getByText('1 late')).toBeVisible()
})
test('opens the project', async () => {
  const { user } = show(<Home />)
  await user.click(screen.getByRole('button', { name: /Alpha/ }))
  expect(location.hash).toBe('#/p/plan')
})
test('only admins can add projects and see people', () => {
  show(<Home />, makeData({ role: 'manager' }))
  expect(screen.queryByRole('button', { name: '+ Add project' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'People' })).toBeNull()
})
test('an empty start tells each person what to do', () => {
  show(<Home />, makeData({ projects: [], role: 'manager' }))
  expect(screen.getByText(/No projects yet/)).toBeVisible()
})
test('signing out with unsent changes asks first', async () => {
  const session = { signOut: vi.fn() }
  const { user } = show(<Menu projectId="p" onClose={() => {}} />, makeData({ waiting: true }), session)
  await user.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(session.signOut).not.toHaveBeenCalled()
  expect(screen.getByText(/Signing out will lose them/)).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Sign out anyway' }))
  expect(session.signOut).toHaveBeenCalled()
})
test('a supervisor’s menu has no editing items', () => {
  show(<Menu projectId="p" onClose={() => {}} />, makeData({ role: 'supervisor' }))
  for (const name of [/Reset all dates/, /Category weights/, /backup/i, /People/, /Delete/, /settings/])
    expect(screen.queryByRole('button', { name })).toBeNull()
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeVisible()
})
