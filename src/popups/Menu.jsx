import { useState } from 'react'
import { useData, useRun, useSession, useToast } from '../data/contexts.js'
import { inCalendar, toIcs } from '../logic/ics.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import { download } from '../ui/download.js'
import Popup from '../ui/Popup.jsx'
import { useOpen } from './open.js'

export default function Menu({ projectId, onClose }) {
  const { member, projects, works, trades, units, contractors, can, actions, waiting } = useData()
  const { signOut } = useSession()
  const open = useOpen()
  const run = useRun()
  const toast = useToast()
  const [leaving, setLeaving] = useState(false)
  const project = projects.find((p) => p.id === projectId)
  const edit = project && can.edit(projectId)
  const item = (label, name, props) => <button className="mi" type="button" onClick={() => open(name, { projectId, ...props })}>{label}</button>
  const exportCalendar = () => {
    if (!works[projectId].some(inCalendar)) return toast('No unfinished work has a deadline yet')
    download(project.name + ' deadlines.ics', 'text/calendar', toIcs(project, works[projectId], trades[projectId], units[projectId], contractors))
    onClose()
  }

  return (
    <Popup title="Menu" onClose={onClose}>
      <div className="lgi first"><b dir="auto">{member.name}</b><span className="role">{member.role}</span><small>{member.id}</small></div>
      {can.admin && item('People', 'people')}
      {can.admin && item('+ Add project', 'newProject')}
      {edit && item('Project settings', 'projectSettings')}
      {edit && item('Category weights', 'weights')}
      {edit && (
        <ConfirmButton className="mi" label={`Reset all dates · ${project.name}`} confirmLabel={`Tap again to reset every date in ${project.name}`}
          onConfirm={() => run(() => actions.clearDates(projectId, works[projectId])) && onClose()} />
      )}
      {project && <button className="mi" type="button" onClick={exportCalendar}>Export deadlines to calendar</button>}
      {can.admin && item('Download backup', 'backup')}
      {can.admin && item('Restore backup', 'restore')}
      {can.admin && project && item(`Delete project · ${project.name}`, 'deleteProject')}
      <button className="mi" type="button" onClick={() => (waiting ? setLeaving(true) : signOut())}>Sign out</button>
      {leaving && (
        <Popup title="Sign out?" onClose={() => setLeaving(false)}>
          <p>Some changes have not been sent yet. Signing out will lose them.</p>
          <button className="big danger" type="button" onClick={signOut}>Sign out anyway</button>
        </Popup>
      )}
    </Popup>
  )
}
