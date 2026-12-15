import { useEffect } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { useToast } from '../data/contexts.js'

/** Keeps the app available without signal. A new version never reloads the page by itself, so nobody loses typing. */
export default function Update() {
  const toast = useToast()
  useEffect(() => {
    const reload = registerSW({ onNeedRefresh: () => toast('New version ready', { label: 'Reload', run: () => reload(true) }) })
  }, [toast])
  return null
}
