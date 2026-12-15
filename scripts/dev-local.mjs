// npm run dev:local: fills the local emulators with test people and data, then starts the app.
// Nothing here can reach a real Firebase project.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, doc, getFirestore, setDoc, terminate, updateDoc, writeBatch } from 'firebase/firestore'
import { STARTING_ROLES } from '../src/logic/access.js'
import { decodeDocs } from '../src/logic/backup.js'

const DATA = 'import-data/start.backup.json'
const projectId = 'demo-northcoast'
const people = JSON.parse(readFileSync(new URL('dev-people.json', import.meta.url)))
const db = getFirestore(initializeApp({ projectId }))
connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: 'owner' }) // 'owner' skips the rules, emulator only

for (const { email, password, name, role } of people) {
  const res = await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts`, {
    method: 'POST',
    headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, emailVerified: false }),
  })
  if (!res.ok) throw new Error(await res.text())
  await setDoc(doc(db, 'members', email), { uid: (await res.json()).localId, name, role, active: true })
}
for (const { id, ...role } of STARTING_ROLES) await setDoc(doc(db, 'roles', id), role)
if (existsSync(DATA)) {
  const docs = decodeDocs(JSON.parse(readFileSync(DATA)))
  for (let i = 0; i < docs.length; i += 200) {
    const batch = writeBatch(db)
    docs.slice(i, i + 200).forEach((d) => batch.set(doc(db, d.path), d.data))
    await batch.commit()
  }
  await updateDoc(doc(db, 'projects/almond'), { people: ['projectmanager@example.com', 'manager@example.com', 'supervisor@example.com'] })
  console.log(`Loaded ${docs.length} documents`)
}
await terminate(db)
spawn('npx', ['vite', ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, VITE_EMULATOR: '1' } }).on('exit', (code) => process.exit(code))
