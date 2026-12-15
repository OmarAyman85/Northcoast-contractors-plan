import { screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import People from '../src/popups/People.jsx'
import ProjectSettings from '../src/popups/ProjectSettings.jsx'
import DeleteProject from '../src/popups/DeleteProject.jsx'
import { makeData, show } from './helpers.jsx'

const members = [
  { id: 'me@example.com', name: 'Me', role: 'admin', active: true },
  { id: 'mia@example.com', name: 'Mia', role: 'manager', active: true },
  { id: 'old@example.com', name: 'Old', role: 'manager', active: false },
  { id: 'sam@example.com', name: 'Sam', role: 'supervisor', active: true },
]
const data = (more) => makeData({ useMembers: () => members, ...more })

async function fill(user, name, email, role) {
  await user.type(screen.getByLabelText('Name'), name)
  await user.type(screen.getByLabelText('Email'), email)
  if (role) await user.selectOptions(screen.getByLabelText('Role'), role)
  await user.click(screen.getByRole('button', { name: '+ Add person' }))
}
test('adds a person with a tidied email', async () => {
  const { user, data: d } = show(<People onClose={() => {}} />, data())
  await fill(user, 'Noor', ' Noor@Example.com ', 'manager')
  expect(d.actions.saveMember).toHaveBeenCalledWith({ id: 'noor@example.com', name: 'Noor', role: 'manager', active: true })
  expect(screen.getByLabelText('Email')).toHaveValue('')
})
test.each([['a wrong email', 'noor', /Check the email/], ['an email with a slash', 'a/b@example.com', /Check the email/], ['a known email', 'MIA@example.com', /already/]])('refuses %s', async (_, email, text) => {
  const { user, data: d } = show(<People onClose={() => {}} />, data())
  await fill(user, 'Noor', email)
  expect(d.actions.saveMember).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent(text)
})
test('changes a role and switches a person off, but never yourself', async () => {
  const { user, data: d } = show(<People onClose={() => {}} />, data())
  const row = (name) => within(screen.getByRole('group', { name }))
  await user.selectOptions(row('Mia').getByLabelText('Role of Mia'), 'supervisor')
  expect(d.actions.saveMember).toHaveBeenCalledWith({ ...members[1], role: 'supervisor' })
  await user.click(row('Sam').getByRole('button', { name: 'Switch off' }))
  await user.click(row('Sam').getByRole('button', { name: 'Tap again to switch off' }))
  expect(d.actions.saveMember).toHaveBeenLastCalledWith({ ...members[3], active: false })
  await user.click(row('Old').getByRole('button', { name: 'Switch on' }))
  expect(d.actions.saveMember).toHaveBeenLastCalledWith({ ...members[2], active: true })
  expect(row('Me').getByLabelText('Role of Me')).toBeDisabled()
  expect(row('Me').queryByRole('button')).toBeNull()
})

test('an admin picks managers and supervisors from active people of that role', async () => {
  const { user, data: d } = show(<ProjectSettings projectId="p" onClose={() => {}} />, data())
  expect(screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))).toEqual(['Mia', 'Sam'])
  await user.click(screen.getByRole('checkbox', { name: 'Sam' }))
  expect(d.actions.saveProject).toHaveBeenCalledWith(d.projects[0], { supervisors: ['sam@example.com'] })
})
test('a manager changes only name, description and unit word', async () => {
  const useMembers = vi.fn(() => [])
  const { user, data: d } = show(<ProjectSettings projectId="p" onClose={() => {}} />, data({ role: 'manager', useMembers }))
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(useMembers).not.toHaveBeenCalled()
  const name = screen.getByLabelText('Name')
  await user.clear(name)
  await user.type(name, 'Beta{Enter}')
  expect(d.actions.saveProject).toHaveBeenCalledWith(d.projects[0], { name: 'Beta' })
  await user.clear(name)
  await user.keyboard('{Enter}')
  expect(d.actions.saveProject).toHaveBeenCalledOnce()
})

test('deleting a project offers a backup and needs two taps', async () => {
  const d = data()
  d.actions.deleteProject.mockResolvedValue()
  const onClose = vi.fn()
  const { user, open } = show(<DeleteProject projectId="p" onClose={onClose} />, d)
  await user.click(screen.getByRole('button', { name: 'Download backup first' }))
  expect(open).toHaveBeenCalledWith('backup')
  await user.click(screen.getByRole('button', { name: 'Delete Alpha' }))
  expect(d.actions.deleteProject).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Tap again to delete Alpha and all its data' }))
  expect(d.actions.deleteProject).toHaveBeenCalledWith(d.projects[0])
  expect(onClose).toHaveBeenCalled()
})
test('a failed delete says so and can be tried again', async () => {
  const d = data()
  d.actions.deleteProject.mockRejectedValue(new Error('offline'))
  const { user, toast } = show(<DeleteProject projectId="p" onClose={() => {}} />, d)
  await user.click(screen.getByRole('button', { name: 'Delete Alpha' }))
  await user.click(screen.getByRole('button', { name: /Tap again/ }))
  expect(toast).toHaveBeenCalledWith('Not everything was deleted. Check the connection and try again.')
  expect(screen.getByRole('button', { name: 'Delete Alpha' })).toBeEnabled()
})
