export default function SyncBadge({ online, waiting }) {
  const text = online ? (waiting ? 'Saving…' : 'Synced') : waiting ? 'Offline, changes saved on this device' : 'Offline'
  return (
    <span className={'sync' + (online && waiting ? ' sv' : '') + (online ? '' : ' off')} role="status">
      <i />
      {text}
    </span>
  )
}
