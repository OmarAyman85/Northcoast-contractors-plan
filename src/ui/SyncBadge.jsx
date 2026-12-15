/** Says something only when changes are not saved yet. online: null while the first answer from the server is awaited */
export default function SyncBadge({ online, waiting }) {
  if (online && !waiting) return <span role="status" />
  const text = online === null ? 'Connecting…' : online ? 'Saving…' : waiting ? 'No internet. Your changes are kept here and sent later' : 'No internet'
  return (
    <span className={'sync' + (online ? ' sv' : ' off')} role="status">
      <i />
      {text}
    </span>
  )
}
