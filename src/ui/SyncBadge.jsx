/** online: null while the first answer from the server is awaited */
export default function SyncBadge({ online, waiting }) {
  const text = online === null ? 'Connecting…' : online ? (waiting ? 'Saving…' : 'Synced') : waiting ? 'Offline, changes saved on this device' : 'Offline'
  return (
    <span className={'sync' + (online && waiting ? ' sv' : '') + (online ? '' : ' off')} role="status">
      <i />
      {text}
    </span>
  )
}
