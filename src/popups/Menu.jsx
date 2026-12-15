import { useState } from 'react'
import { useData, useRun, useSession, useToast } from '../data/contexts.js'
import { inCalendar, toIcs } from '../logic/ics.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import { download } from '../ui/download.js'
import Popup from '../ui/Popup.jsx'
import { useOpen } from './open.js'

/** section: 'project' | 'app' (admins) | 'account', one for each button in the top bar */
export default function Menu({ section, projectId, onClose }) {
  const { member, projects, works, trades, units, contractors, can, actions, waiting } = useData()
  const { signOut } = useSession()
  const open = useOpen()
  const run = useRun()
  const toast = useToast()
  const [leaving, setLeaving] = useState(false)
  const project = projects.find((p) => p.id === projectId)
  const edit = project && can.edit(projectId)
  const item = (label, name, className = 'mi') => <button className={className} type="button" onClick={() => open(name, { projectId })}>{label}</button>
  const exportCalendar = () => {
    if (!works[projectId].some(inCalendar)) return toast('No unfinished work has a deadline yet')
    download(project.name + ' deadlines.ics', 'text/calendar', toIcs(project, works[projectId], trades[projectId], units[projectId], contractors))
    onClose()
  }

  return (
    <Popup title={{ project: project?.name, app: 'App', account: 'Account' }[section]} onClose={onClose}>
      {section === 'project' && (
        <>
          {edit && item('Project settings', 'projectSettings')}
          {edit && item('Weights', 'weights')}
          <button className="mi" type="button" onClick={exportCalendar}>Add deadlines to my calendar</button>
          {edit && (
            <ConfirmButton className="mi risk" label="Reset all dates" confirmLabel={`Tap again to reset every date in ${project.name}`}
              onConfirm={() => run(() => actions.clearDates(projectId, works[projectId])) && onClose()} />
          )}
          {can.admin && item('Delete project', 'deleteProject', 'mi risk')}
        </>
      )}
      {section === 'app' && (
        <>
          {item('People', 'people', 'mi phone')}
          {item('History', 'history', 'mi phone')}
          {item('+ Add project', 'newProject')}
          {item('Download backup', 'backup')}
          {item('Restore backup', 'restore')}
        </>
      )}
      {section === 'account' && (
        <>
          <div className="lgi first"><b dir="auto">{member.name}</b><span className="role">{member.role}</span><small>{member.id}</small></div>
          <button className="mi" type="button" onClick={() => (waiting ? setLeaving(true) : signOut())}>Sign out</button>
        </>
      )}
      {leaving && (
        <Popup title="Sign out?" onClose={() => setLeaving(false)}>
          <p>Some changes have not been sent yet. Signing out will lose them.</p>
          <button className="big danger" type="button" onClick={signOut}>Sign out anyway</button>
        </Popup>
      )}
    </Popup>
  )
}
