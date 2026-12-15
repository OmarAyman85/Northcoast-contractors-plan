import { useData, useRun } from '../data/contexts.js'
import { todayIso } from '../logic/dates.js'
import { buildRows } from '../logic/progress.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import { AddRow, SavedInput } from '../ui/fields.jsx'
import Popup from '../ui/Popup.jsx'

export default function EditWorks({ projectId, unitId, onClose }) {
  const { units, works, trades, actions } = useData()
  const run = useRun()
  const p = projectId
  const unit = units[p].find((u) => u.id === unitId)
  const rows = buildRows(works[p], trades[p], unitId, todayIso())
  const remove = (name, onConfirm) => (
    <ConfirmButton className="rmv" label={<><span aria-hidden="true">Remove</span><span className="visually-hidden">Remove {name}</span></>} confirmLabel="Tap again" onConfirm={onConfirm} />
  )
  return (
    <Popup title="Edit works" subtitle={unit.title} onClose={onClose}>
      <div className="form">
        <h3 className="sec">Add a work to {unit.title}</h3>
        <AddRow label="New work" placeholder="New work name, e.g. Waterproofing" onAdd={(name) => run(() => actions.addWork(p, unit, name))} />
        <h3 className="sec">Works in {unit.title}</h3>
        <p className="hint">Changing a work's name renames it in the whole project. Adding and removing affect only {unit.title}.</p>
        {rows.map((row) => {
          const trade = trades[p].find((t) => t.id === row.tradeId)
          return (
            <div className="ew" key={row.tradeId}>
              <div className="addrow">
                {trade ? <SavedInput aria-label="Work name" maxLength={100} value={trade.name} onSave={(name) => run(() => actions.renameTrade(p, trade, name))} /> : <span>{row.name}</span>}
                {remove(row.name, () => actions.removeCategory(p, unit, row))}
              </div>
              {row.hasSteps && row.steps.map((s) => (
                <div className="addrow in" key={s.id}>
                  <SavedInput aria-label="Step name" maxLength={100} value={s.step} onSave={(name) => run(() => actions.renameStep(p, s, name))} />
                  {remove(s.step, () => actions.removeStep(p, s))}
                </div>
              ))}
              <div className="addsub"><AddRow label={`New step in ${row.name}`} placeholder={`Add a step under ${row.name}`} onAdd={(name) => run(() => actions.addSteps(p, unit, row, [name]))} /></div>
            </div>
          )
        })}
      </div>
    </Popup>
  )
}
