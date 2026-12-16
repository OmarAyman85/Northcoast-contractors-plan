import { useState } from 'react'
import { useData } from '../data/contexts.js'
import { todayIso } from '../logic/dates.js'
import { buildRows, percentOf, unitFlags, unitProgress } from '../logic/progress.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import { Chevron } from '../ui/icons.jsx'
import Popup from '../ui/Popup.jsx'
import { DueTag, PostponedTag } from '../ui/Tags.jsx'
import Tick from '../ui/Tick.jsx'
import Comments from './Comments.jsx'
import EditWorks from './EditWorks.jsx'
import Team from './Team.jsx'
import Work from './Work.jsx'

const GROUPS = [
  ['In progress', (r) => !r.done && r.contractorIds.length],
  ['Not assigned yet', (r) => !r.done && !r.contractorIds.length],
  ['Done ✓', (r) => r.done],
]

export default function Unit({ projectId, unitId, onClose }) {
  const { projects, units, works, trades, contractors, actions, can, useComments } = useData()
  const [inner, setInner] = useState(null) // {name: 'work'|'team'|'notes'|'edit', tradeId, blocked}
  const p = projectId
  const comments = useComments(p, unitId) ?? []
  const project = projects.find((x) => x.id === p)
  const unit = units[p].find((u) => u.id === unitId)
  const today = todayIso()
  const rows = buildRows(works[p], trades[p], unitId, today)
  const flags = unitFlags(rows, today)
  const percent = percentOf(unitProgress(rows))
  const notes = comments.filter((c) => !c.tradeId)
  const on = (tradeId) => comments.filter((c) => c.tradeId === tradeId)
  const close = () => setInner(null)
  const row = inner?.name === 'work' && rows.find((r) => r.tradeId === inner.tradeId)

  const tick = (r) => (r.hasSteps ? setInner({ name: 'work', tradeId: r.tradeId, blocked: !r.done }) : actions.setDone(p, r.steps[0], !r.done))

  return (
    <Popup title={unit.title} subtitle={`${project.name} · ${rows.filter((r) => r.done).length} of ${rows.length} works done · ${percent}%`} onClose={onClose} sheet wide>
      <div className="bar"><b style={{ width: percent + '%' }} /></div>
      {unit.mock && <p className="ban"><b>Mock-up {project.unitWord}.</b></p>}
      {flags.problem > 0 && <p className="ban r"><b>Problem: </b>{flags.problem} work{flags.problem > 1 && 's'} postponed 3 times or more.</p>}
      {flags.late > 0 && <p className="ban"><b>Overdue: </b>{flags.late} work{flags.late > 1 && 's'} past the deadline.</p>}
      <div className="tools">
        {can.may('works', p) && <button className="chip" type="button" onClick={() => setInner({ name: 'edit' })}>Edit works (+ / −)</button>}
        {can.may('dates', p) && <ConfirmButton key={unitId} label={`Reset dates of ${unit.title}`} onConfirm={() => actions.clearDates(p, works[p].filter((w) => w.unitId === unitId))} />}
        <button className="chip" type="button" onClick={() => setInner({ name: 'team' })}>Team</button>
        {can.may('seeComments', p) && <button className="chip" type="button" onClick={() => setInner({ name: 'notes' })}>Notes{notes.length > 0 && ` (${notes.length})`}</button>}
      </div>
      {!rows.length && <p className="empty">No works yet.{can.may('works', p) && ' Use Edit works to add some.'}</p>}
      {GROUPS.map(([title, belongs]) => {
        const list = rows.filter(belongs)
        return list.length > 0 && (
          <div className="grp" key={title}>
            <h3>{title} <span>{list.length} work{list.length > 1 && 's'}</span></h3>
            {list.map((r) => (
              <div className={'item' + (r.done ? ' dn' : '')} key={r.tradeId}>
                <div className="rr">
                  {can.may('tick', p) ? <Tick name={r.name} done={r.done} onClick={() => tick(r)} /> : <span className="gap" />}
                  <button className="nm" type="button" onClick={() => setInner({ name: 'work', tradeId: r.tradeId })}>
                    <span className="n" dir="auto">{r.name}</span>
                    <span className="sm">
                      {can.may('seeContractors') && (
                        <span className={r.contractorIds.length ? '' : 'w'} dir="auto">
                          {contractors.filter((c) => r.contractorIds.includes(c.id)).map((c) => c.name).join(' & ') || 'Assign contractor'}
                        </span>
                      )}
                      {!r.hasSteps && r.steps[0].note && <span className="tag">{r.steps[0].note}</span>}
                      <DueTag left={r.daysLeft} always={r.counted} />
                      <PostponedTag times={r.postponed} />
                      {r.hasSteps && <span className="tag nt">{r.steps.filter((s) => s.done).length}/{r.steps.length} steps</span>}
                      {on(r.tradeId).length > 0 && <span className="tag nt">{on(r.tradeId).length} comment{on(r.tradeId).length > 1 && 's'}</span>}
                    </span>
                  </button>
                  <span className="chev"><Chevron /></span>
                </div>
              </div>
            ))}
          </div>
        )
      })}
      {row && <Work projectId={p} unit={unit} row={row} comments={on(row.tradeId)} blocked={inner.blocked} onClose={close} />}
      {inner?.name === 'team' && <Team projectId={p} unit={unit} onClose={close} />}
      {inner?.name === 'edit' && <EditWorks projectId={p} unitId={unitId} onClose={close} />}
      {inner?.name === 'notes' && (
        <Popup title="Notes – ملاحظات" subtitle={unit.title} onClose={close}>
          <Comments projectId={p} unitId={unitId} tradeId={null} list={notes} />
        </Popup>
      )}
    </Popup>
  )
}
