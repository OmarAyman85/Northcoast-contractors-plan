import { PROBLEM } from '../logic/progress.js'

export const days = (n) => `${n} day${n === 1 ? '' : 's'}`

/** `always`: count down from far away too, not only in the last 3 days. */
export function DueTag({ left, always }) {
  if (left === null || (left > 3 && !always)) return null
  if (left > 3) return <span className="tag">{days(left)} left</span>
  return left < 0 ? <span className="tag bad">Late {days(-left)}</span> : <span className="tag amb">{left ? `Due in ${days(left)}` : 'Due today'}</span>
}
export function PostponedTag({ times }) {
  if (!times) return null
  const problem = times >= PROBLEM
  return <span className={'tag ' + (problem ? 'bad' : 'amb')}>{problem && 'Problem · '}postponed {times}×</span>
}
