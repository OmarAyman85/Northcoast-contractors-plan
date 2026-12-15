import { useEffect, useState } from 'react'
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, doc, onSnapshot, terminate, waitForPendingWrites } from 'firebase/firestore'
import { auth, db } from './firebase.js'
import { createOutbox } from './outbox.js'
import { SEEN } from './useAccess.js'
import { SessionContext } from './contexts.js'

const NOTICE = 'np_notice'
const WAS_IN = 'np_was_in'
const CLEAR = 'np_clear' // the data stored here must go; stays until that has worked

// Signs out and removes the project data stored on this device
async function leave(notice) {
  if (notice) sessionStorage.setItem(NOTICE, notice)
  localStorage.removeItem(WAS_IN)
  localStorage.removeItem('np_outbox')
  localStorage.removeItem(SEEN)
  await signOut(auth)
  await terminate(db)
  await clearIndexedDbPersistence(db).catch(() => {}) // another open tab still holds it; that tab clears it too
  location.reload()
}

const clear = () => clearIndexedDbPersistence(db).then(() => localStorage.removeItem(CLEAR), () => {})

// Removes the project data stored on this device and loads what the person may still see.
// A change that did not get through is reported after the reload, from the outbox.
let refreshing = false
async function refresh() {
  if (refreshing) return
  refreshing = true
  localStorage.setItem(CLEAR, '1') // other open tabs hear this and let go of the data too
  await Promise.race([waitForPendingWrites(db).catch(() => {}), new Promise((done) => setTimeout(done, 5000))])
  await terminate(db)
  await clear()
  location.reload()
}

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined: not known yet
  const [member, setMember] = useState(undefined) // null: the server says there is no access
  const [notice] = useState(() => {
    const text = sessionStorage.getItem(NOTICE)
    sessionStorage.removeItem(NOTICE)
    return text
  })

  useEffect(() => {
    let stop
    let left = false
    const start = () => {
      if (left) return
      stop = onAuthStateChanged(auth, (u) => {
        setUser(u)
        setMember(undefined)
      })
    }
    // only possible before anything reads the database
    if (localStorage.getItem(CLEAR)) clear().then(start)
    else start()
    const heard = (e) => e.key === CLEAR && e.newValue && refresh()
    addEventListener('storage', heard)
    return () => {
      left = true
      stop?.()
      removeEventListener('storage', heard)
    }
  }, [])

  const email = user?.email?.toLowerCase()
  useEffect(() => {
    if (!email) return
    return onSnapshot(
      doc(db, 'members', email),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.exists() && snap.data().active) {
          localStorage.setItem(WAS_IN, '1')
          setMember({ id: email, ...snap.data() })
        } else if (!snap.metadata.fromCache) {
          if (!localStorage.getItem(WAS_IN)) return setMember(null)
          const lost = createOutbox(localStorage).lost()
          leave('Your access was switched off.' + (lost.length ? ` Not saved: ${lost.join('; ')}.` : ''))
        }
      },
      () => setMember(null),
    )
  }, [email])

  const state =
    user === undefined ? 'loading' : !user ? 'signedOut' : member === undefined ? 'loading' : member ? 'ready' : 'noAccess'

  const value = {
    state,
    member,
    email,
    notice,
    signIn: (mail, password) => signInWithEmailAndPassword(auth, mail, password),
    reset: (mail) => sendPasswordResetEmail(auth, mail),
    signOut: () => leave(),
    refresh,
  }
  return <SessionContext value={value}>{children}</SessionContext>
}
