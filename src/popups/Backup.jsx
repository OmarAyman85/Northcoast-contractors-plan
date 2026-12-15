import { useState } from 'react'
import { exportAll } from '../data/backupIo.js'
import { db } from '../data/firebase.js'
import { todayIso } from '../logic/dates.js'
import { download } from '../ui/download.js'
import Popup from '../ui/Popup.jsx'

export default function Backup({ onClose }) {
  const [state, setState] = useState('')
  const start = async () => {
    setState('busy')
    try {
      const backup = await exportAll(db)
      download(`scas-residential-${todayIso()}.backup.json`, 'application/json', JSON.stringify(backup))
      setState(`Saved ${backup.docs.length} items to your downloads.`)
    } catch {
      setState('failed')
    }
  }
  return (
    <Popup title="Download backup" onClose={onClose}>
      <div className="form">
        <p>One file with everything in the app: projects, plans and photos, works, contractors, people, comments, chat and history. Use Restore backup to put it back.</p>
        <p className="hint">It holds names and emails, so keep it somewhere private. Passwords are not in it.</p>
        {state === 'failed' && <p className="err" role="alert">The backup was not downloaded. Check the connection and try again.</p>}
        {state && !['busy', 'failed'].includes(state) && <p role="status">{state}</p>}
        <button className="big" type="button" disabled={state === 'busy'} onClick={start}>{state === 'busy' ? 'Preparing…' : 'Download backup'}</button>
      </div>
    </Popup>
  )
}
