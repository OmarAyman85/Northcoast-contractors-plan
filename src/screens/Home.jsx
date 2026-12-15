import { useData } from '../data/contexts.js'
import { todayIso } from '../logic/dates.js'
import { buildRows, projectProgress, unitFlags } from '../logic/progress.js'
import { useOpen } from '../popups/open.js'
import { navigate } from '../ui/history.js'
import { Dots } from '../ui/icons.jsx'
import SyncBadge from '../ui/SyncBadge.jsx'

export const percent = (x) => Math.round(x * 100) + '%'

function Card({ project, index }) {
  const { units, works, trades, useImage } = useData()
  const { id } = project
  const cover = useImage(id, 'cover')
  const plan = useImage(id, 'plan')
  const today = todayIso()
  const done = percent(projectProgress(units[id], works[id], trades[id], today))
  const late = units[id].reduce((n, u) => n + unitFlags(buildRows(works[id], trades[id], u.id, today), today).late, 0)
  const count = units[id].length
  return (
    <button className="pc" type="button" style={{ '--i': index }} onClick={() => navigate(id)}>
      {(cover ?? plan) ? <img src={cover ?? plan} alt="" /> : <span className="noimg" />}
      <span className="pcs">
        <span className="h2" dir="auto">{project.name}</span>
        <span className="p" dir="auto">{project.description}</span>
        <span className="bar"><b style={{ width: done }} /></span>
        <span className="pst">
          <span>{count} {project.unitWord}{count === 1 ? '' : 's'}</span>
          <span>{done} done</span>
          {late > 0 && <span className="lt">{late} late</span>}
        </span>
        <span className="pgo">Open →</span>
      </span>
    </button>
  )
}

export default function Home() {
  const { member, projects, can, online, waiting } = useData()
  const open = useOpen()
  return (
    <main className="hm" id="home">
      <div className="box">
        <img className="lgo" src={import.meta.env.BASE_URL + 'logo.png'} alt="SCAS Residential" />
        <div className="hh">
          <div><div className="sub">Welcome</div><h1 dir="auto">{member.name}</h1></div>
          <div className="hb">
            <SyncBadge online={online} waiting={waiting} />
            <button className="ib" type="button" aria-label="Menu" onClick={() => open('menu')}><Dots /></button>
          </div>
        </div>
        <div className="chrow">
          <button className="chip" type="button" onClick={() => open('chat')}>💬 Team chat</button>
          <button className="chip" type="button" onClick={() => open('history')}>{can.admin ? 'Change log · all' : 'My changes'}</button>
          {can.admin && <button className="chip" type="button" onClick={() => open('people')}>People</button>}
          {can.admin && <button className="chip" type="button" onClick={() => open('newProject')}>+ Add project</button>}
        </div>
        {projects.length ? <p className="sub">Choose a project</p> : (
          <p className="empty">{can.admin ? 'No projects yet. Add one, or restore a backup from the menu.' : 'No projects yet. An admin can add one.'}</p>
        )}
        <div className="pgrid">{projects.map((p, i) => <Card key={p.id} project={p} index={i} />)}</div>
      </div>
    </main>
  )
}
