import { useState } from 'react'
import { useData } from '../data/contexts.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import Popup from '../ui/Popup.jsx'

const ROLES = ['admin', 'manager', 'supervisor']
const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/ // no slash: the email is the document's name
const Roles = () => ROLES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)

export default function People({ onClose }) {
  const { member, actions, useMembers } = useData()
  const list = useMembers()
  const [error, setError] = useState('')
  const add = (e) => {
    e.preventDefault()
    const fields = new FormData(e.target)
    const id = fields.get('email').trim().toLowerCase()
    const name = fields.get('name').trim()
    if (!name) return setError('Enter a name.')
    if (!EMAIL.test(id)) return setError('Check the email address.')
    if (!list || list.some((m) => m.id === id)) return setError('This email is already on the list.')
    actions.saveMember({ id, name, role: fields.get('role'), active: true })
    setError('')
    e.target.reset()
  }
  return (
    <Popup title="People" onClose={onClose}>
      <p className="hint">Add someone's email here first. Then they open the app and choose “First time? Create your password”. Pick their projects in Project settings.</p>
      {list?.map((m) => {
        const self = m.id === member.id
        return (
          <div className={'lgi urow' + (m.active ? '' : ' off')} role="group" aria-label={m.name} key={m.id}>
            <div className="who"><b dir="auto">{m.name}</b><small>{m.id}{!m.active && ' · switched off'}{self && ' · you'}</small></div>
            <select aria-label={'Role of ' + m.name} value={m.role} disabled={self} onChange={(e) => actions.saveMember({ ...m, role: e.target.value })}><Roles /></select>
            {!self && (m.active
              ? <ConfirmButton className="lk" label="Switch off" confirmLabel="Tap again to switch off" onConfirm={() => actions.saveMember({ ...m, active: false })} />
              : <button className="lk" type="button" onClick={() => actions.saveMember({ ...m, active: true })}>Switch on</button>)}
          </div>
        )
      })}
      <form className="form" onSubmit={add} noValidate>
        <label className="fl"><span>Name</span><input className="fi" name="name" dir="auto" maxLength={60} /></label>
        <label className="fl"><span>Email</span><input className="fi" name="email" type="text" inputMode="email" autoCapitalize="none" autoComplete="off" /></label>
        <label className="fl"><span>Role</span><select className="fi" name="role" defaultValue="supervisor"><Roles /></select></label>
        <p className="err" role="alert">{error}</p>
        <button className="big" type="submit">+ Add person</button>
      </form>
    </Popup>
  )
}
