import { useCallback, useState } from 'react'
import { DataProvider } from './data/DataProvider.jsx'
import { SessionProvider } from './data/session.jsx'
import { useData, useSession } from './data/contexts.js'
import { POPUPS } from './popups/index.js'
import { OpenContext } from './popups/open.js'
import Home from './screens/Home.jsx'
import Project from './screens/Project.jsx'
import SignIn from './screens/SignIn.jsx'
import { useRoute } from './ui/history.js'
import Toasts from './ui/Toasts.jsx'

function Main() {
  const { projects } = useData()
  const { projectId, tab } = useRoute()
  const [popup, setPopup] = useState(null)
  const open = useCallback((name, props) => setPopup(name ? { name, props } : null), [])
  const Shown = popup && POPUPS[popup.name]
  return (
    <OpenContext value={open}>
      {projects.some((p) => p.id === projectId) ? <Project key={projectId} projectId={projectId} tab={tab} /> : <Home />}
      {Shown && <Shown key={popup.name + JSON.stringify(popup.props)} {...popup.props} onClose={() => open(null)} />}
    </OpenContext>
  )
}

function Gate() {
  const { state, member } = useSession()
  if (state === 'loading') return <p className="empty loading">Loading…</p>
  if (state !== 'ready') return <SignIn />
  return <DataProvider member={member}><Main /></DataProvider>
}

export default function App() {
  return (
    <SessionProvider>
      <Toasts>
        <Gate />
      </Toasts>
    </SessionProvider>
  )
}
