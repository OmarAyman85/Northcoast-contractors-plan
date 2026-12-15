import { useState } from 'react'
import { useData, useRun } from '../data/contexts.js'
import { daysLeft, todayIso } from '../logic/dates.js'
import { AddRow, ContractorInput, DateInput } from '../ui/fields.jsx'
import { Chevron } from '../ui/icons.jsx'
import Popup from '../ui/Popup.jsx'
import { DueTag, PostponedTag } from '../ui/Tags.jsx'
import Tick from '../ui/Tick.jsx'
import Comments from './Comments.jsx'

const namesOf = (work, contractors) => work.contractorIds.map((id) => contractors.find((c) => c.id === id)?.name).filter(Boolean).join(' & ')

function Fields({ projectId, work }) {
  const { contractors, actions, can } = useData()
  const run = useRun()
  const p = projectId
  if (!can.edit(p))
    return (
      <dl className="facts">
        <dt>Contractor</dt><dd dir="auto">{namesOf(work, contractors) || 'Not assigned yet'}</dd>
        <dt>Start</dt><dd>{work.start ?? '—'}</dd>
        <dt>Deadline</dt><dd>{work.deadline ?? '—'}</dd>
      </dl>
    )
  const addNew = (name) => {
    let id
    run(() => (id = actions.addContractor(name)))
    return id
  }
  return (
    <>
      <ContractorInput ids={work.contractorIds} contractors={contractors} onNew={addNew} onChange={(ids) => actions.setContractors(p, work, ids)} />
      <div className="f2">
        <DateInput label="Start" value={work.start} onSave={(d) => actions.setStart(p, work, d)} />
        <DateInput label="Deadline" value={work.deadline} onSave={(d) => actions.setDeadline(p, work, d)} />
      </div>
      {(work.start || work.deadline || work.postponed > 0) && (
        <button className="lk" type="button" onClick={() => actions.clearDates(p, [work])}>Clear start, deadline and postponed count</button>
      )}
    </>
  )
}

function Step({ projectId, work }) {
  const { contractors, actions, can } = useData()
  const [open, setOpen] = useState(false)
  const names = namesOf(work, contractors)
  return (
    <div className={'stpc' + (open ? ' open' : '')} role="group" aria-label={work.step}>
      <div className="rr">
        {can.tick(projectId) ? <Tick name={work.step} done={work.done} onClick={() => actions.setDone(projectId, work, !work.done)} /> : <span className="gap" />}
        <button className="nm" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="n" dir="auto">{work.step}{work.done && !can.tick(projectId) && ' ✓'}</span>
          <span className="sm">
            <span className={names ? '' : 'w'} dir="auto">{names || 'Not assigned yet'}</span>
            {work.note && <span className="tag">{work.note}</span>}
            <DueTag left={!work.done && work.deadline ? daysLeft(work.deadline, todayIso()) : null} />
            <PostponedTag times={work.postponed} />
          </span>
        </button>
        <span className="chev"><Chevron /></span>
      </div>
      {open && <div className="stpb"><Fields projectId={projectId} work={work} /></div>}
    </div>
  )
}

export default function Work({ projectId, unit, row, comments, blocked, onClose }) {
  const { actions, can } = useData()
  const run = useRun()
  const left = row.steps.filter((s) => !s.done).map((s) => s.step)
  const addSteps = (names) => run(() => actions.addSteps(projectId, unit, row, names))
  return (
    <Popup title={row.name} subtitle={unit.title} onClose={onClose}>
      <div className="form">
        {blocked && left.length > 0 && <p className="ban" role="status">Finish all steps first. Left: {left.join(', ')}</p>}
        {row.hasSteps ? row.steps.map((s) => <Step key={s.id} projectId={projectId} work={s} />) : <Fields projectId={projectId} work={row.steps[0]} />}
        {can.edit(projectId) && (
          <div className="steps">
            {!row.hasSteps && (
              <>
                <span className="sub">Split this work into steps:</span>
                <div className="chips">
                  <button className="chip" type="button" onClick={() => addSteps(['First fix', 'Second fix', 'Final fix'])}>+ First, Second, Final fix</button>
                  <button className="chip" type="button" onClick={() => addSteps(['First fix', 'Final fix'])}>+ First, Final fix</button>
                </div>
              </>
            )}
            <AddRow label="Add step" placeholder="Add your own step" onAdd={(name) => addSteps([name])} />
          </div>
        )}
        <div className="fl"><span>Comments – everyone sees name and time</span></div>
        <Comments projectId={projectId} unitId={unit.id} tradeId={row.tradeId} list={comments} />
      </div>
    </Popup>
  )
}
