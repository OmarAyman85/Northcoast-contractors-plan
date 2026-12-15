import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useToast } from '../src/data/contexts.js'
import Toasts from '../src/ui/Toasts.jsx'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())
const Say = ({ text }) => { const toast = useToast(); return <button onClick={() => toast(text)}>say</button> }
const say = (text) => { render(<Toasts><Say text={text} /></Toasts>); fireEvent.click(screen.getByText('say')); act(() => vi.advanceTimersByTime(600_000)) }

test('a change that was not saved stays on screen until it is dismissed', () => {
  say('Not saved: marked done: Painting')
  expect(screen.getByText(/Not saved/)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByText(/Not saved/)).toBeNull()
})
test('other messages go away by themselves', () => {
  say('Too small, try again')
  expect(screen.queryByText(/Too small/)).toBeNull()
})
