import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import ProjectEditor from '../src/popups/ProjectEditor.jsx'
import { show } from './helpers.jsx'

vi.mock('../src/logic/image.js', () => ({ shrinkImage: async () => ({ data: 'data:plan', width: 1000, height: 500 }) }))
beforeEach(() => {
  // the plan is 700 × 350 units, shown at the same size
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 700, height: 350 })
})
async function start() {
  const s = show(<ProjectEditor onClose={() => {}} />)
  s.data.actions.createProject.mockReturnValue('new')
  const tapPlan = (x, y) => fireEvent.click(document.querySelector('.dplan svg'), { clientX: x, clientY: y })
  const addPlan = () => s.user.upload(screen.getByLabelText('Picture of the master plan'), new File(['x'], 'plan.png', { type: 'image/png' })).then(() => screen.findByText(/Mark each/))
  const mark = async (a, b, name) => {
    tapPlan(...a)
    tapPlan(...b)
    if (name) await s.user.type(screen.getByLabelText('Name of this unit'), name + '{Enter}')
  }
  const create = () => s.user.click(screen.getByRole('button', { name: 'Create project' }))
  return { ...s, addPlan, mark, create, error: () => screen.getByRole('alert').textContent }
}

test('asks for what is missing, in order', async () => {
  const s = await start()
  await s.create()
  expect(s.error()).toBe('Enter a project name.')
  await s.user.type(screen.getByLabelText('Name'), 'Palm')
  await s.create()
  expect(s.error()).toBe('Add the picture of the master plan first.')
  await s.addPlan()
  await s.create()
  expect(s.error()).toBe('Mark at least one unit on the plan.')
  expect(s.data.actions.createProject).not.toHaveBeenCalled()
})
test('creates the project with the marked units and listed works', async () => {
  const s = await start()
  await s.user.type(screen.getByLabelText('Name'), 'Palm')
  await s.addPlan()
  await s.mark([100, 90], [40, 20], 'V1') // corners in any order
  await s.mark([200, 20], [260, 90], 'V2')
  await s.create()
  expect(s.data.actions.createProject).toHaveBeenCalledWith({
    project: { name: 'Palm', description: '', unitWord: 'unit', planWidth: 700, planHeight: 350 },
    image: 'data:plan',
    units: [{ label: 'V1', rect: { x: 40, y: 20, w: 60, h: 70 } }, { label: 'V2', rect: { x: 200, y: 20, w: 60, h: 70 } }],
    tradeNames: ['Block Work', 'Plastering', 'Electrical', 'Plumbing', 'Painting'],
  })
  expect(location.hash).toBe('#/new/plan')
})
test('refuses a tiny box and a used name', async () => {
  const s = await start()
  await s.addPlan()
  await s.mark([10, 10], [15, 80])
  expect(s.toast).toHaveBeenCalledWith('Too small, try again')
  await s.mark([10, 10], [80, 80], 'V1')
  await s.mark([110, 10], [180, 80], 'v1')
  expect(s.toast).toHaveBeenCalledWith('This name already exists')
})
test('a work listed twice is added once', async () => {
  const s = await start()
  await s.user.type(screen.getByLabelText('Name'), 'Palm')
  const works = screen.getByLabelText(/Works for every unit/)
  await s.user.clear(works)
  await s.user.type(works, 'Paint, paint, , Doors')
  await s.addPlan()
  await s.mark([10, 10], [80, 80], 'V1')
  await s.create()
  expect(s.data.actions.createProject.mock.calls[0][0].tradeNames).toEqual(['Paint', 'Doors'])
})
test('closing with something entered asks first', async () => {
  const onClose = vi.fn()
  const { user } = show(<ProjectEditor onClose={onClose} />)
  await user.type(screen.getByLabelText('Name'), 'Palm')
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(screen.getByLabelText('Name')).toHaveValue('Palm')
  await user.click(screen.getByRole('button', { name: 'Close' }))
  await user.click(screen.getByRole('button', { name: 'Leave' }))
  expect(onClose).toHaveBeenCalledOnce()
})
