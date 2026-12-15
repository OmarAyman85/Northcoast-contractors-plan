import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from '../src/App.jsx'

test('a signed-out visitor sees the sign-in screen', async () => {
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'SCAS Residential' })).toBeVisible()
})
