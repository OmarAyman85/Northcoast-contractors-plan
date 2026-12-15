import { act, screen } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { Main } from '../src/App.jsx'
import { readyProjects } from '../src/data/DataProvider.jsx'
import { navigate } from '../src/ui/history.js'
import { makeData, show } from './helpers.jsx'

beforeEach(() => navigate('p'))

test('a project deleted by someone else closes its screens instead of crashing', async () => {
  const { user, rerender } = show(<Main />)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  await user.click(screen.getByRole('button', { name: 'Category weights' }))
  expect(screen.getByRole('dialog', { name: 'Category weights' })).toBeVisible()
  rerender(<Main />, makeData({ projects: [] }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText(/No projects yet/)).toBeVisible()
  await act(() => new Promise((r) => setTimeout(r, 50)))
})
test('a project appears only when all its parts have arrived', () => {
  const parts = { units: { a: [], b: [] }, works: { a: [], b: [] }, trades: { a: [] } }
  expect(readyProjects([{ id: 'a' }, { id: 'b' }], parts).map((p) => p.id)).toEqual(['a'])
})
