import { PROBLEM } from '../logic/progress.js'

export const days = (n) => `${n} day${n === 1 ? '' : 's'}`

export function DueTag({ left }) {
  if (left === null || left > 3) return null
  return left < 0 ? <span className="tag bad">Late {days(-left)}</span> : <span className="tag amb">{left ? `Due in ${days(left)}` : 'Due today'}</span>
}
export function PostponedTag({ times }) {
  if (!times) return null
  const problem = times >= PROBLEM
  return <span className={'tag ' + (problem ? 'bad' : 'amb')}>{problem && 'Problem · '}postponed {times}×</span>
}
