import { useData, useToast } from '../data/contexts.js'
import { SavedInput } from '../ui/fields.jsx'
import Popup from '../ui/Popup.jsx'

function Access({ project }) {
  const { actions, useMembers } = useData()
  const members = useMembers() ?? []
  return [['Managers: edit everything in this project', 'managers', 'manager'], ['Supervisors: tick works and comment', 'supervisors', 'supervisor']].map(([title, field, role]) => {
    const people = members.filter((m) => m.active && m.role === role)
    const chosen = project[field]
    const toggle = (id) => actions.saveProject(project, { [field]: chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id] })
    return (
      <fieldset className="tl" key={field}>
        <legend>{title}</legend>
        {people.map((m) => (
          <label className="prow pick" key={m.id}>
            <input type="checkbox" aria-label={m.name} checked={chosen.includes(m.id)} onChange={() => toggle(m.id)} />
            <span dir="auto">{m.name}</span><small>{m.id}</small>
          </label>
        ))}
        {!people.length && <p className="empty">No one has the {role} role yet. Add them in People.</p>}
      </fieldset>
    )
  })
}

export default function ProjectSettings({ projectId, onClose }) {
  const { projects, can, actions } = useData()
  const toast = useToast()
  const project = projects.find((p) => p.id === projectId)
  const field = (label, name, required) => (
    <label className="fl">
      <span>{label}</span>
      <SavedInput className="fi" maxLength={200} value={project[name]} onSave={(text) => {
        const value = text.trim()
        if (required && !value) return toast('This cannot be empty')
        actions.saveProject(project, { [name]: value })
      }} />
    </label>
  )
  return (
    <Popup title="Project settings" subtitle={project.name} onClose={onClose}>
      <div className="form">
        <p className="hint">Changes save by themselves.</p>
        <h3 className="sec">Details</h3>
        {field('Name', 'name', true)}
        {field('Description', 'description')}
        {field('What do you call one unit? (villa, building...)', 'unitWord', true)}
        {can.admin && <h3 className="sec">Who works on this project</h3>}
        {can.admin && <Access project={project} />}
      </div>
    </Popup>
  )
}
