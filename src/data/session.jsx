import { useEffect, useState } from 'react'
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, doc, onSnapshot, terminate } from 'firebase/firestore'
import { auth, db } from './firebase.js'
import { createOutbox } from './outbox.js'
import { SessionContext } from './contexts.js'

const NOTICE = 'np_notice'
const WAS_IN = 'np_was_in'

// Signs out and removes the project data stored on this device
async function leave(notice) {
  if (notice) sessionStorage.setItem(NOTICE, notice)
  localStorage.removeItem(WAS_IN)
  localStorage.removeItem('np_outbox')
  await signOut(auth)
  await terminate(db)
  await clearIndexedDbPersistence(db).catch(() => {}) // another open tab still holds it; that tab clears it too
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

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u)
        setMember(undefined)
      }),
    [],
  )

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
  }
  return <SessionContext value={value}>{children}</SessionContext>
}
