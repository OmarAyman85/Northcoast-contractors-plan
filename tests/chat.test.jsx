import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Chat from '../src/popups/Chat.jsx'
import History from '../src/popups/History.jsx'
import { makeData, show } from './helpers.jsx'

const messages = [
  { id: '1', by: 'other@example.com', name: 'Other', text: 'hello', at: null },
  { id: '2', by: 'me@example.com', name: 'Me', text: 'hi', at: null },
]
test('sends a message', async () => {
  const { user, data } = show(<Chat onClose={() => {}} />)
  expect(screen.getByText(/No messages yet/)).toBeVisible()
  await user.type(screen.getByLabelText('Message'), 'good morning{Enter}')
  expect(data.actions.sendChat).toHaveBeenCalledWith('good morning')
})
test('people delete their own messages, admins any', async () => {
  const { user, data, rerender } = show(<Chat onClose={() => {}} />, makeData({ role: 'manager', useChat: () => messages }))
  expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  expect(data.actions.deleteChat).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Tap again to delete' }))
  expect(data.actions.deleteChat).toHaveBeenCalledWith(messages[1])
  rerender(<Chat onClose={() => {}} />, makeData({ useChat: () => messages }))
  expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2)
})
test('history names the person and the project, even a deleted one', () => {
  const useLog = () => [
    { id: 'a', projectId: 'p', by: 'x', name: 'Zed', text: 'marked done: Painting', at: null },
    { id: 'b', projectId: 'gone', by: 'x', name: 'Zed', text: 'deleted project Old', at: null },
  ]
  const { rerender } = show(<History onClose={() => {}} />, makeData({ useLog }))
  expect(screen.getByRole('dialog', { name: 'History' })).toBeVisible()
  expect(screen.getByText('Zed · Alpha · just now')).toBeVisible()
  expect(screen.getByText('Zed · just now')).toBeVisible()
  rerender(<History onClose={() => {}} />, makeData({ role: 'supervisor', useLog }))
  expect(screen.getByText('Your latest 100 changes')).toBeVisible()
})
test('new messages keep working when the browser’s scrolling returns a promise', () => {
  Element.prototype.scrollIntoView = () => Promise.resolve()
  try {
    const { rerender } = show(<Chat onClose={() => {}} />)
    rerender(<Chat onClose={() => {}} />, makeData({ useChat: () => messages }))
    expect(screen.getByText('hello')).toBeVisible()
  } finally {
    delete Element.prototype.scrollIntoView
  }
})
