import { useState } from 'react'
import { useData, useToast } from '../data/contexts.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import Popup from '../ui/Popup.jsx'
import { useOpen } from './open.js'

export default function DeleteProject({ projectId, onClose }) {
  const { projects, units, works, can, actions } = useData()
  const toast = useToast()
  const open = useOpen()
  const [project] = useState(() => projects.find((p) => p.id === projectId)) // it disappears from the list while deleting
  const [counts] = useState(() => `${units[projectId].length} units and ${works[projectId].length} works`)
  const [busy, setBusy] = useState(false)
  const remove = async () => {
    setBusy(true)
    try {
      await actions.deleteProject(project)
      onClose()
      toast(`Deleted ${project.name}`)
    } catch {
      setBusy(false)
      toast('Not everything was deleted. Check the connection and try again.')
    }
  }
  return (
    <Popup title="Delete project" subtitle={project.name} onClose={busy ? () => false : onClose}>
      <div className="form">
        <p>This removes {project.name} for everyone, with its plan, {counts}, and all comments. It cannot be undone, except by restoring a backup.</p>
        {can.admin && <button className="ghost" type="button" disabled={busy} onClick={() => open('backup')}>Download backup first</button>}
        {busy ? <p role="status">Deleting…</p> : (
          <ConfirmButton className="big danger" label={'Delete ' + project.name} confirmLabel={`Tap again to delete ${project.name} and all its data`} onConfirm={remove} />
        )}
      </div>
    </Popup>
  )
}
