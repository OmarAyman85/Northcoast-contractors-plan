import { useState } from 'react'
import { useData, useRun } from '../data/contexts.js'
import { groupByContractor } from '../logic/contractors.js'
import { GmailField, SavedInput } from '../ui/fields.jsx'

function Card({ group, gmail, onUnit }) {
  const { can, actions } = useData()
  const run = useRun()
  const [renaming, setRenaming] = useState(false)
  const { contractor, pending, total, jobs } = group
  return (
    <article className="ccard" aria-label={contractor.name}>
      <h3>
        {renaming ? (
          <span onBlur={() => setRenaming(false)} onKeyDown={(e) => e.key === 'Enter' && setRenaming(false)}>
            <SavedInput className="rn" aria-label="New name" maxLength={100} autoFocus value={contractor.name} onSave={(name) => run(() => actions.renameContractor(contractor, name))} />
          </span>
        ) : (
          <span className="cap" dir="auto">
            {contractor.name} {can.may('contractorList') && <button className="lk" type="button" aria-label={'Rename ' + contractor.name} onClick={() => setRenaming(true)}>✎</button>}
          </span>
        )}
        <small>{pending ? `${pending} of ${total} left` : `all ${total} done`}</small>
      </h3>
      {can.admin && <GmailField kind="contractor" person={contractor} value={gmail} />}
      {jobs.map(({ trade, units }) => (
        <div className="job" key={trade.id}>
          <div dir="auto">{trade.name}</div>
          <div className="units">
            {units.map(({ unit, done }) => (
              <button type="button" key={unit.id} className={done ? 'dn' : ''} aria-label={`${unit.label}, ${trade.name}${done ? ', done' : ''}`} onClick={() => onUnit(unit.id)}>{unit.label}</button>
            ))}
          </div>
        </div>
      ))}
    </article>
  )
}

export default function ContractorView({ projectId, onUnit }) {
  const { works, trades, units, contractors, projects, useGmails } = useData()
  const gmails = useGmails()
  const [text, setText] = useState('')
  const word = projects.find((p) => p.id === projectId).unitWord
  const find = text.trim().toLowerCase()
  const groups = groupByContractor(works[projectId], trades[projectId], units[projectId], contractors).filter((g) =>
    [g.contractor.name, ...g.jobs.flatMap((j) => [j.trade.name, ...j.units.map((u) => u.unit.label)])].some((s) => s.toLowerCase().includes(find)))
  const label = `Search by contractor, work or ${word}`
  return (
    <section className="view enter">
      <label className="sub" htmlFor="q">{label}</label>
      <input className="q" id="q" type="search" dir="auto" autoComplete="off" placeholder={label} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="cards">{groups.map((g) => <Card key={g.contractor.id} group={g} gmail={gmails[g.contractor.id]} onUnit={onUnit} />)}</div>
      {!groups.length && <p className="empty">{find ? 'No contractor matches.' : 'No contractors assigned yet.'}</p>}
    </section>
  )
}
