import { useEffect, useRef } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { useSession, useToast } from '../data/contexts.js'

/** Keeps the app available without signal. A new version asks before reloading, unless there is no typing to lose. */
export default function Update() {
  const toast = useToast()
  const { state } = useSession()
  const now = useRef(state)
  now.current = state
  useEffect(() => {
    const typing = () => [...document.querySelectorAll('input')].some((i) => i.value)
    const reload = registerSW({
      onNeedRefresh() {
        if (now.current !== 'ready' && !typing()) return reload(true)
        toast('The app has been improved', { label: 'Refresh', run: () => reload(true) })
      },
    })
  }, [toast])
  return null
}
