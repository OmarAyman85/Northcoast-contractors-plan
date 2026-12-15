import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import SignIn from '../src/screens/SignIn.jsx'
import { SessionContext } from '../src/data/contexts.js'

const show = (session) => {
  const api = { signIn: vi.fn(), create: vi.fn(), reset: vi.fn(), resend: vi.fn(), refresh: vi.fn(), signOut: vi.fn() }
  Object.assign(api, session)
  render(<SessionContext value={api}><SignIn /></SessionContext>)
  return { api, user: userEvent.setup() }
}
const refuse = (code) => vi.fn().mockRejectedValue(Object.assign(new Error(code), { code }))

test('signs in with a tidied email', async () => {
  const { api, user } = show({ state: 'signedOut' })
  await user.type(screen.getByLabelText('Email'), '  Ann@Example.COM ')
  await user.type(screen.getByLabelText('Password'), 'secret1')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(api.signIn).toHaveBeenCalledWith('ann@example.com', 'secret1')
})
test.each([
  ['auth/invalid-credential', 'Email or password is not correct.'],
  ['auth/network-request-failed', 'No connection. Try again when you are online.'],
])('%s is explained', async (code, text) => {
  const { user } = show({ state: 'signedOut', signIn: refuse(code) })
  await user.type(screen.getByLabelText('Email'), 'a@b.co')
  await user.type(screen.getByLabelText('Password'), 'wrong12')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(text)
})
test('a new person creates their password', async () => {
  const { api, user } = show({ state: 'signedOut' })
  await user.click(screen.getByRole('button', { name: 'First time? Create your password' }))
  await user.type(screen.getByLabelText('Email'), 'ann@example.com')
  await user.type(screen.getByLabelText('New password'), 'secret1')
  await user.click(screen.getByRole('button', { name: 'Create password' }))
  expect(api.create).toHaveBeenCalledWith('ann@example.com', 'secret1')
})
test('a forgotten password sends a link', async () => {
  const { api, user } = show({ state: 'signedOut' })
  await user.click(screen.getByRole('button', { name: 'Forgot password' }))
  await user.type(screen.getByLabelText('Email'), 'ann@example.com')
  await user.click(screen.getByRole('button', { name: 'Send reset link' }))
  expect(api.reset).toHaveBeenCalledWith('ann@example.com')
  expect(await screen.findByText(/link is on its way/)).toBeVisible()
})
test('an unconfirmed person can resend or continue', async () => {
  const { api, user } = show({ state: 'unverified', email: 'ann@example.com', refresh: vi.fn().mockResolvedValue(false) })
  expect(screen.getByRole('heading', { name: 'Confirm your email' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Resend' }))
  expect(api.resend).toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: "I've confirmed" }))
  expect(await screen.findByRole('alert')).toHaveTextContent('not confirmed yet')
})
test('a person nobody added is told what to do', () => {
  show({ state: 'noAccess', email: 'ann@example.com' })
  expect(screen.getByText(/Ask an admin to add you\./)).toBeVisible()
})
test('shows why the person was signed out', () => {
  show({ state: 'signedOut', notice: 'Your access was switched off.' })
  expect(screen.getByText('Your access was switched off.')).toBeVisible()
})
