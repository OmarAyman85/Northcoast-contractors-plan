import { screen, waitFor, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { RULES } from '../src/logic/access.js'
import Access from '../src/popups/Access.jsx'
import Menu from '../src/popups/Menu.jsx'
import { makeData, show } from './helpers.jsx'

const members = [
  { id: 'a', name: 'Mia', role: 'manager', active: true }, { id: 'b', name: 'Old', role: 'manager', active: false }, { id: 'c', name: 'Sam', role: 'supervisor', active: true },
]
const start = (change) => {
  const data = makeData({ useMembers: () => members })
  for (const name of ['addRole', 'renameRole', 'saveRules', 'removeRole']) data.actions[name].mockResolvedValue()
  change?.(data)
  const onClose = vi.fn()
  return { ...show(<Access onClose={onClose} />, data), onClose, manager: data.roles[2] }
}
const pick = (user, name) => user.click(screen.getByRole('button', { name }))
const flip = (user, name) => user.click(screen.getByRole('switch', { name }))
const offline = () => Promise.reject(Object.assign(new Error('Failed to get document'), { code: 'unavailable' }))

test('lists every role, and all rules in three groups', async () => {
  const { user } = start()
  const roles = within(screen.getByRole('group', { name: 'Role' }))
  expect(roles.getAllByRole('button').map((b) => b.textContent)).toEqual(['Admin', 'Project manager', 'Manager', 'Supervisor', '+ Add role'])
  await pick(user, 'Manager')
  expect(screen.getByRole('heading', { name: 'Manager · 2 people' })).toBeVisible()
  expect(screen.getAllByRole('switch').map((s) => s.getAttribute('aria-label') ?? s.labels[0].querySelector('span').textContent)).toEqual(RULES.map((r) => r.text))
  for (const group of ['Where', 'See', 'Do']) expect(screen.getByRole('group', { name: group })).toBeVisible()
  expect(screen.getByRole('switch', { name: 'Set weights' })).toBeChecked()
  expect(screen.getByRole('switch', { name: 'Delete projects' })).not.toBeChecked()
  expect(screen.getByText(RULES.find((r) => r.note).note)).toBeVisible()
  expect(screen.getByText('People, backups and this list are for admins only.')).toBeVisible()
})
test('an admin’s own role is locked', async () => {
  const { user } = start()
  await pick(user, 'Admin')
  for (const s of screen.getAllByRole('switch')) {
    expect(s).toBeChecked()
    expect(s).toBeDisabled()
  }
  expect(screen.queryByRole('button', { name: /Rename|Remove/ })).toBeNull()
})
test('nothing changes until it is saved; rules that need each other switch together', async () => {
  const { user, data, manager } = start()
  await pick(user, 'Manager')
  await flip(user, 'Contractor names')
  for (const name of ['Contractor names', 'Assign contractors to works', 'Add and rename contractors']) expect(screen.getByRole('switch', { name })).not.toBeChecked()
  expect(screen.getByText('3 changes not saved')).toBeVisible()
  expect(data.actions.saveRules).not.toHaveBeenCalled()
  await pick(user, 'Undo')
  expect(screen.getByRole('switch', { name: 'Contractor names' })).toBeChecked()
  expect(screen.queryByText(/not saved/)).toBeNull()
  await flip(user, 'Contractor names')
  await pick(user, 'Save changes')
  expect(data.actions.saveRules).toHaveBeenCalledWith(manager, { seeContractors: false, assign: false, contractorList: false })
  expect(screen.queryByText(/not saved/)).toBeNull()
})
test('what another admin saves meanwhile is kept, and only my own change is sent', async () => {
  const { user, data, rerender } = start()
  await pick(user, 'Manager')
  await flip(user, 'Set weights')
  const off = { seeContractors: false, assign: false, contractorList: false }
  const roles = data.roles.map((r) => (r.id === 'manager' ? { ...r, rules: { ...r.rules, ...off } } : r))
  rerender(<Access onClose={() => {}} />, { ...data, roles })
  expect(screen.getByRole('switch', { name: 'Contractor names' })).not.toBeChecked()
  expect(screen.getByText('1 change not saved')).toBeVisible()
  await pick(user, 'Save changes')
  expect(data.actions.saveRules).toHaveBeenCalledWith(roles[2], { weights: false })
})
test('unsaved changes go when another admin removes the role', async () => {
  const { user, data, rerender } = start()
  await pick(user, 'Manager')
  await flip(user, 'Set weights')
  rerender(<Access onClose={() => {}} />, { ...data, roles: data.roles.filter((r) => r.id !== 'manager') })
  expect(screen.queryByText(/not saved/)).toBeNull()
})
test('switching back by hand leaves nothing to save', async () => {
  const { user } = start()
  await pick(user, 'Manager')
  await flip(user, 'Set weights')
  expect(screen.getByText('1 change not saved')).toBeVisible()
  await flip(user, 'Set weights')
  expect(screen.queryByText(/not saved/)).toBeNull()
})
test('leaving with unsaved changes asks first', async () => {
  const { user, onClose } = start()
  await pick(user, 'Manager')
  await flip(user, 'Set weights')
  await pick(user, 'Supervisor')
  await pick(user, 'Keep editing')
  expect(screen.getByText('1 change not saved')).toBeVisible()
  await pick(user, 'Close')
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible()
  await pick(user, 'Leave')
  expect(onClose).toHaveBeenCalled()
})
test('another role opens after choosing to leave the changes', async () => {
  const { user } = start()
  await pick(user, 'Manager')
  await flip(user, 'Set weights')
  await pick(user, 'Supervisor')
  await pick(user, 'Leave')
  expect(screen.getByRole('heading', { name: 'Supervisor · 1 person' })).toBeVisible()
  expect(screen.queryByText(/not saved/)).toBeNull()
})
test('a failed save says so and keeps the choices', async () => {
  const { user } = start((d) => d.actions.saveRules.mockImplementation(offline))
  await pick(user, 'Manager')
  await flip(user, 'Set weights')
  await pick(user, 'Save changes')
  expect(await screen.findByRole('alert')).toHaveTextContent('Not saved. Check the connection and try again.')
  expect(screen.getByRole('switch', { name: 'Set weights' })).not.toBeChecked()
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
})
test('adds a role with everything off and opens it', async () => {
  const { user, data, rerender } = start((d) => d.actions.addRole.mockResolvedValue('r9'))
  await pick(user, '+ Add role')
  await user.type(screen.getByLabelText('Name of the new role'), 'Client{Enter}')
  expect(data.actions.addRole).toHaveBeenCalledWith('Client')
  rerender(<Access onClose={() => {}} />, { ...data, roles: [...data.roles, { id: 'r9', name: 'Client', order: 4, rules: {} }] })
  expect(await screen.findByRole('heading', { name: 'Client · 0 people' })).toBeVisible()
  for (const s of screen.getAllByRole('switch')) expect(s).not.toBeChecked()
})
test('a name in use is refused and stays to be corrected', async () => {
  const { user } = start((d) => d.actions.addRole.mockRejectedValue(new Error('This name is already used')))
  await pick(user, '+ Add role')
  await user.type(screen.getByLabelText('Name of the new role'), 'manager{Enter}')
  expect(await screen.findByRole('alert')).toHaveTextContent('This name is already used')
  expect(screen.getByLabelText('Name of the new role')).toHaveValue('manager')
})
test('renames a role', async () => {
  const { user, data, manager } = start()
  await pick(user, 'Manager')
  await pick(user, 'Rename')
  const input = screen.getByLabelText('New name for Manager')
  await user.clear(input)
  await user.type(input, 'Site manager')
  await pick(user, 'Save name')
  expect(data.actions.renameRole).toHaveBeenCalledWith(manager, 'Site manager')
  await waitFor(() => expect(screen.queryByLabelText('New name for Manager')).toBeNull())
})
test('removing needs two taps, and a role in use says who has it', async () => {
  const { user, data, manager } = start((d) => d.actions.removeRole.mockRejectedValue(new Error('Still used by Mia, Old')))
  await pick(user, 'Manager')
  await pick(user, 'Remove')
  expect(data.actions.removeRole).not.toHaveBeenCalled()
  await pick(user, 'Tap again to remove Manager')
  expect(data.actions.removeRole).toHaveBeenCalledWith(manager)
  expect(await screen.findByRole('alert')).toHaveTextContent('Still used by Mia, Old')
})
test('only admins find it in App', async () => {
  const menu = <Menu section="app" onClose={() => {}} />
  const { user, open, rerender } = show(menu)
  await pick(user, 'Roles and access')
  expect(open.mock.calls[0][0]).toBe('access')
  rerender(menu, makeData({ role: 'manager', rules: Object.fromEntries(RULES.map((r) => [r.key, true])) }))
  expect(screen.queryByRole('button', { name: 'Roles and access' })).toBeNull()
})
