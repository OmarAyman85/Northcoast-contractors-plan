import { useState } from 'react'
import { restoreAll } from '../data/backupIo.js'
import { useData } from '../data/contexts.js'
import { db } from '../data/firebase.js'
import { checkBackup } from '../logic/backup.js'
import ConfirmButton from '../ui/ConfirmButton.jsx'
import Popup from '../ui/Popup.jsx'

export default function Restore({ onClose }) {
  const { member } = useData()
  const [backup, setBackup] = useState(null)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(null) // [written, all]
  const [result, setResult] = useState(null)

  const choose = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const checked = checkBackup(await file.text())
    setBackup(checked.ok ? checked.backup : null)
    setError(checked.ok ? '' : checked.error)
    setResult(null)
  }
  const start = async () => {
    setError('')
    setProgress([0, backup.docs.length])
    try {
      setResult(await restoreAll(db, backup, member.id, (...now) => setProgress(now)))
      setBackup(null)
    } catch {
      setError('The restore stopped before the end. Check the connection, then run it again with the same file.')
    }
    setProgress(null)
  }
  const date = backup && new Date(backup.exportedAt)
  return (
    <Popup title="Restore backup" onClose={progress ? () => false : onClose}>
      <div className="form">
        <p>Everything in the file replaces the current version, including people's roles and anyone switched off since then. Roles in the file replace the current ones. Things added after the backup stay, and your own access does not change.</p>
        {!progress && <label className="fl"><span>Backup file</span><input className="fi" type="file" accept=".json,application/json" onChange={choose} /></label>}
        {error && <p className="err" role="alert">{error}</p>}
        {backup && !progress && (
          <>
            <p>{Number.isNaN(+date) ? 'Backup of unknown date' : `Backup from ${date.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}`} with {backup.docs.length} items.</p>
            <ConfirmButton className="big danger" label="Restore" confirmLabel="Tap again to restore" onConfirm={start} />
          </>
        )}
        {progress && <p role="status">Restoring {progress[0]} of {progress[1]}… Keep the app open.</p>}
        {result && <p role="status">Done. {result.written} items restored, {result.skipped} left as they were.</p>}
      </div>
    </Popup>
  )
}
