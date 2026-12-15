import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, inMemoryPersistence, initializeAuth } from 'firebase/auth'
import { app, local } from './firebase.js'

/** Creates a sign-in account and returns its ID. Uses a second connection, or the admin would be signed in as the new person. */
export async function createAccount(email, password) {
  const other = initializeApp(app.options, 'new-account')
  try {
    const auth = initializeAuth(other, { persistence: inMemoryPersistence })
    if (local) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    return (await createUserWithEmailAndPassword(auth, email, password)).user.uid
  } finally {
    await deleteApp(other)
  }
}
