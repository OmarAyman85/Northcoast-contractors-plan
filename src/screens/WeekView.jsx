import { useData } from '../data/contexts.js'
import { daysLeft, dueStatus, todayIso } from '../logic/dates.js'
import { PROBLEM } from '../logic/progress.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import { days } from '../ui/Tags.jsx'

export default function WeekView({ projectId, onUnit }) {
  const { works, trades, units, contractors, can, actions } = useData()
  const today = todayIso()
  const list = works[projectId].flatMap((work) => {
    const unit = units[projectId].find((u) => u.id === work.unitId)
    if (!unit) return []
    const trade = trades[projectId].find((t) => t.id === work.tradeId)
    const person = contractors.find((c) => c.id === work.contractorIds[0])?.name.split(' ')[0]
    const text = [unit.title, (trade?.name ?? 'Unnamed work') + (work.step && ' – ' + work.step), person].filter(Boolean).join(' · ')
    return [{ work, unit, text, left: work.deadline ? daysLeft(work.deadline, today) : 0, status: dueStatus(work, today) }]
  })
  const sections = [
    ['Problems · postponed 3 times or more', 'bad', list.filter((x) => x.work.postponed >= PROBLEM), (x) => `${x.work.postponed}×`],
    ['Overdue', 'bad', list.filter((x) => x.status === 'late'), (x) => days(-x.left)],
    ['Due within 3 days', 'warn', list.filter((x) => x.status === 'soon'), (x) => (x.left ? days(x.left) : 'today')],
  ].filter(([, , items]) => items.length)
  return (
    <section className="view enter">
      {sections.length > 0 && can.may('dates', projectId) && (
        <ConfirmButton label="Reset all dates and problems" onConfirm={() => actions.clearDates(projectId, works[projectId])} />
      )}
      {!sections.length && <p className="empty">Nothing urgent. No late, postponed or due-soon works.</p>}
      {sections.map(([title, style, items, note]) => (
        <section className="panel" key={title} aria-label={title}>
          <h3>{title}</h3>
          <div className="units">
            {items.sort((a, b) => a.left - b.left).map((x) => (
              <button type="button" className={style} key={x.work.id} dir="auto" onClick={() => onUnit(x.unit.id)}>{x.text} ({note(x)})</button>
            ))}
          </div>
        </section>
      ))}
    </section>
  )
}
