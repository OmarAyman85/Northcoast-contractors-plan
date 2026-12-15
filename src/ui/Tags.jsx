import { PROBLEM } from '../logic/progress.js'

export function DueTag({ left }) {
  if (left === null || left > 3) return null
  return left < 0 ? <span className="tag bad">Late {-left} d</span> : <span className="tag amb">{left ? `Due in ${left} d` : 'Due today'}</span>
}
export function PostponedTag({ times }) {
  if (!times) return null
  const problem = times >= PROBLEM
  return <span className={'tag ' + (problem ? 'bad' : 'amb')}>{problem && 'Problem · '}postponed {times}×</span>
}
