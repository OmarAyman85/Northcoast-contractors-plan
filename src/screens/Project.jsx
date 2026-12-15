import { useEffect, useState } from 'react'
import { useData, useToast } from '../data/contexts.js'
import { todayIso } from '../logic/dates.js'
import { shrinkImage } from '../logic/image.js'
import { buildRows, unitFlags } from '../logic/progress.js'
import Unit from '../popups/Unit.jsx'
import { useOpen } from '../popups/open.js'
import { navigate } from '../ui/history.js'
import { Dots } from '../ui/icons.jsx'
import SyncBadge from '../ui/SyncBadge.jsx'
import ContractorView from './ContractorView.jsx'
import PlanView from './PlanView.jsx'
import WeekView from './WeekView.jsx'

function Photo({ project, slot, index, plan }) {
  const { can, actions, useImage } = useData()
  const toast = useToast()
  const own = useImage(project.id, slot)
  // without a photo, show a different part of the plan in each place
  const tall = project.planHeight > project.planWidth * 1.5
  const part = tall ? ['50% 6%', '50% 50%', '50% 94%'] : ['0% 50%', '50% 50%', '100% 50%']
  const picture = own ?? plan
  const style = { '--i': index, backgroundImage: picture ? `url("${picture}")` : undefined, ...(!own && { backgroundSize: tall ? '100% auto' : '230% auto', backgroundPosition: part[index] }) }
  const change = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      actions.setImage(project.id, slot, (await shrinkImage(file)).data)
    } catch (error) {
      toast(error.message)
    }
  }
  return (
    <div className={'ph' + (index ? '' : ' big')} style={style}>
      {can.edit(project.id) && (
        <label className="cam" title={`Change photo ${index + 1}`}>
          📷<input className="visually-hidden" type="file" accept="image/*" aria-label={`Change photo ${index + 1}`} onChange={change} />
        </label>
      )}
    </div>
  )
}

const TABS = [['plan', 'Plan'], ['contractors', 'By contractor'], ['week', 'This week']]

export default function Project({ projectId, tab }) {
  const { projects, units, works, trades, online, waiting, useImage } = useData()
  const open = useOpen()
  const [unitId, setUnitId] = useState(null)
  const project = projects.find((p) => p.id === projectId)
  const plan = useImage(projectId, 'plan')
  const today = todayIso()
  const urgent = units[projectId].reduce((n, u) => {
    const { late, soon } = unitFlags(buildRows(works[projectId], trades[projectId], u.id, today), today)
    return n + late + soon
  }, 0)

  useEffect(() => {
    if (!unitId) return
    const phone = innerWidth < 700
    document.getElementById('lot-' + unitId)?.scrollIntoView?.({ behavior: 'smooth', block: phone ? 'start' : 'center', inline: 'center' })
  }, [unitId, tab])

  const showUnit = (id) => {
    navigate(projectId, 'plan')
    setUnitId(id)
  }

  return (
    <main className="app">
      <div className="lside">
        <div className="hero">{['photo1', 'photo2', 'photo3'].map((slot, i) => <Photo key={slot} project={project} slot={slot} index={i} plan={plan} />)}</div>
        <div className="chips" id="qa">
          <button className="chip" type="button" onClick={() => navigate(null)}>⌂ Home</button>
          <button className="chip" type="button" onClick={() => open('chat')}>💬 Chat</button>
          <button className="chip" type="button" onClick={() => open('history')}>History</button>
        </div>
        <div className="top">
          <div className="tt"><h1 dir="auto">{project.name}</h1><div className="sub2" dir="auto">{project.description}</div></div>
          <SyncBadge online={online} waiting={waiting} />
          <button className="ib" type="button" aria-label="Menu" onClick={() => open('menu', { projectId })}><Dots /></button>
        </div>
        {projects.length > 1 && (
          <div className="seg" id="proj" role="group" aria-label="Project">
            {projects.map((p) => <button type="button" key={p.id} aria-pressed={p.id === projectId} onClick={() => navigate(p.id, tab)}>{p.name}</button>)}
          </div>
        )}
        <div className="seg" id="tabs" role="group" aria-label="View">
          {TABS.map(([name, text]) => (
            <button type="button" key={name} aria-pressed={tab === name} onClick={() => navigate(projectId, name)}>
              {text}{name === 'week' && urgent > 0 && <span className="bdg">{urgent}</span>}
            </button>
          ))}
        </div>
      </div>
      {tab === 'plan' && <PlanView project={project} onUnit={setUnitId} selected={unitId} />}
      {tab === 'contractors' && <ContractorView projectId={projectId} onUnit={showUnit} />}
      {tab === 'week' && <WeekView projectId={projectId} onUnit={showUnit} />}
      {unitId && units[projectId].some((u) => u.id === unitId) && <Unit projectId={projectId} unitId={unitId} onClose={() => setUnitId(null)} />}
    </main>
  )
}
