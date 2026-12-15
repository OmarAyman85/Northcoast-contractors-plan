import { DataProvider } from './data/DataProvider.jsx'
import { SessionProvider } from './data/session.jsx'
import { useSession } from './data/contexts.js'
import SignIn from './screens/SignIn.jsx'
import Toasts from './ui/Toasts.jsx'

function Gate() {
  const { state, member } = useSession()
  if (state === 'loading') return <p className="empty loading">Loading…</p>
  if (state !== 'ready') return <SignIn />
  return <DataProvider member={member}>{null}</DataProvider>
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
