import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from '../src/App.jsx'

test('shows the app name', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Northcoast Plan' })).toBeVisible()
})
