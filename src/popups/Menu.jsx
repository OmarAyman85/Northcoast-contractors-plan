import { useState } from 'react'
import { useData, useRun, useSession, useToast } from '../data/contexts.js'
import { inCalendar, toIcs } from '../logic/ics.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import { download } from '../ui/download.js'
import Popup from '../ui/Popup.jsx'
import { useOpen } from './open.js'

/** section: 'project' | 'app' | 'account', one for each button in the top bar */
export default function Menu({ section, projectId, onClose }) {
  const { member, roles, projects, works, trades, units, contractors, can, actions, waiting } = useData()
  const { signOut } = useSession()
  const open = useOpen()
  const run = useRun()
  const toast = useToast()
  const [leaving, setLeaving] = useState(false)
  const project = projects.find((p) => p.id === projectId)
  const may = (rule) => project && can.may(rule, projectId)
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
          {may('details') && item('Project settings', 'projectSettings')}
          {may('weights') && item('Weights', 'weights')}
          <button className="mi" type="button" onClick={exportCalendar}>Add deadlines to my calendar</button>
          {may('dates') && (
            <ConfirmButton className="mi risk" label="Reset all dates" confirmLabel={`Tap again to reset every date in ${project.name}`}
              onConfirm={() => run(() => actions.clearDates(projectId, works[projectId])) && onClose()} />
          )}
          {may('deleteProjects') && item('Delete project', 'deleteProject', 'mi risk')}
        </>
      )}
      {section === 'app' && (
        <>
          {can.admin && item('People', 'people', 'mi phone')}
          {can.admin && item('Roles and access', 'access')}
          {can.may('history') && item('History', 'history', can.admin ? 'mi phone' : 'mi')}
          {can.may('addProjects') && item('+ Add project', 'newProject')}
          {can.admin && item('Download backup', 'backup')}
          {can.admin && item('Restore backup', 'restore')}
        </>
      )}
      {section === 'account' && (
        <>
          <div className="lgi first"><b dir="auto">{member.name}</b><span className="role">{roles.find((r) => r.id === member.role)?.name}</span><small>{member.id}</small></div>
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
