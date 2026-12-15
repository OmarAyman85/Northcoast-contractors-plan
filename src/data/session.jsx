import { useEffect, useState } from 'react'
import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'firebase/auth'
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

/** After the email link is opened, the rules need a token that says so; the stored one can still say no for an hour. */
export async function carryConfirmation(user) {
  try {
    if (!(await user.getIdTokenResult()).claims.email_verified) await user.getIdToken(true)
  } catch {
    // no connection: go on with what is stored on the device
  }
}

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined: not known yet
  const [confirmed, setConfirmed] = useState(false)
  const [checking, setChecking] = useState(false)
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
        // who was let in before already has a good token, and must not wait for a weak signal
        setConfirmed(!!u?.emailVerified && !!localStorage.getItem(WAS_IN))
        setChecking(!!u?.emailVerified && !localStorage.getItem(WAS_IN))
        if (u?.emailVerified && !localStorage.getItem(WAS_IN))
          carryConfirmation(u).then(() => {
            if (auth.currentUser !== u) return
            setConfirmed(true)
            setChecking(false)
          })
      }),
    [],
  )

  const email = user?.email?.toLowerCase()
  useEffect(() => {
    if (!email || !confirmed) return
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
  }, [email, confirmed])

  const state =
    user === undefined || checking ? 'loading' : !user ? 'signedOut' : !confirmed ? 'unverified' : member === undefined ? 'loading' : member ? 'ready' : 'noAccess'

  const value = {
    state,
    member,
    email,
    notice,
    signIn: (mail, password) => signInWithEmailAndPassword(auth, mail, password),
    create: async (mail, password) => sendEmailVerification((await createUserWithEmailAndPassword(auth, mail, password)).user),
    reset: (mail) => sendPasswordResetEmail(auth, mail),
    resend: () => sendEmailVerification(user),
    refresh: async () => {
      await user.reload()
      if (user.emailVerified) {
        await user.getIdToken(true) // the rules read the token, so it must carry the confirmation
        setConfirmed(true)
      }
      return user.emailVerified
    },
    signOut: () => leave(),
  }
  return <SessionContext value={value}>{children}</SessionContext>
}
