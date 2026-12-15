import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Crash from '../src/ui/Crash.jsx'

test('an unexpected error shows a way out instead of a blank page', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const Broken = () => { throw new Error('boom') }
  render(<Crash><Broken /></Crash>)
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  expect(screen.getByRole('button', { name: 'Reload' })).toBeVisible()
  vi.restoreAllMocks()
})
