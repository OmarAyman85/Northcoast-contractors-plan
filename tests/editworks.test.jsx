import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import EditWorks from '../src/popups/EditWorks.jsx'
import { makeData, show } from './helpers.jsx'

const start = (data = makeData()) => show(<EditWorks projectId="p" unitId="1A" onClose={() => {}} />, data)

test('adds a work, and keeps the text when it is refused', async () => {
  const { user, data, toast } = start()
  const input = screen.getByLabelText('New work')
  await user.type(input, 'Waterproofing{Enter}')
  expect(data.actions.addWork).toHaveBeenCalledWith('p', data.units.p[0], 'Waterproofing')
  expect(input).toHaveValue('')
  data.actions.addWork.mockImplementation(() => { throw new Error('This work already exists') })
  await user.type(input, 'Plastering{Enter}')
  expect(toast).toHaveBeenCalledWith('This work already exists')
  expect(input).toHaveValue('Plastering')
})
test('renaming a category warns that it changes the whole project', async () => {
  const { user, data } = start()
  expect(screen.getByText(/renames it in the whole project/)).toBeVisible()
  const input = screen.getByDisplayValue('Plastering')
  await user.clear(input)
  await user.type(input, 'Plaster{Enter}')
  expect(data.actions.renameTrade).toHaveBeenCalledWith('p', data.trades.p[1], 'Plaster')
})
test('a refused name goes back to the old one', async () => {
  const data = makeData()
  data.actions.renameTrade.mockImplementation(() => { throw new Error('This name is already used') })
  const { user, toast } = start(data)
  const input = screen.getByDisplayValue('Plastering')
  await user.clear(input)
  await user.type(input, 'Painting{Enter}')
  expect(toast).toHaveBeenCalledWith('This name is already used')
  expect(screen.getByDisplayValue('Plastering')).toBe(input)
})
test('removing a work or step needs two taps', async () => {
  const { user, data } = start()
  await user.click(screen.getByRole('button', { name: 'Remove Plastering' }))
  expect(data.actions.removeCategory).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Tap again' }))
  expect(data.actions.removeCategory.mock.calls[0][2]).toMatchObject({ name: 'Plastering' })
  await user.click(screen.getByRole('button', { name: 'Remove Final walls' }))
  await user.click(screen.getByRole('button', { name: 'Tap again' }))
  expect(data.actions.removeStep).toHaveBeenCalledWith('p', data.works.p[3])
})
test('adds a step under a work', async () => {
  const { user, data } = start()
  await user.type(screen.getByLabelText('New step in Plastering'), 'Primer{Enter}')
  const [project, unit, row, names] = data.actions.addSteps.mock.calls[0]
  expect([project, unit.id, row.name, names]).toEqual(['p', '1A', 'Plastering', ['Primer']])
})
