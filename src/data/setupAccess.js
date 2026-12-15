import { collection, deleteField, doc, getDocsFromServer, runTransaction, serverTimestamp } from 'firebase/firestore'
import { peopleOf, STARTING_ROLES } from '../logic/access.js'
import { whileOnline } from './online.js'

/** Creates the first roles, and moves each project's old lists of managers and supervisors into one. All or nothing, and only once. */
export function setupAccess(db, member) {
  return whileOnline(async () => {
    const read = async (path) => (await getDocsFromServer(collection(db, path))).docs
    const members = (await read('members')).map((d) => ({ id: d.id, ...d.data() }))
    const projects = (await read('projects')).map((d) => d.ref)
    return runTransaction(db, async (tx) => {
      if ((await tx.get(doc(db, 'roles/admin'))).exists()) return false
      const current = await Promise.all(projects.map((ref) => tx.get(ref)))
      for (const { id, ...role } of STARTING_ROLES) tx.set(doc(db, 'roles', id), role)
      for (const p of current)
        if (p.exists()) tx.update(p.ref, { people: peopleOf(p.data(), members), managers: deleteField(), supervisors: deleteField() })
      tx.set(doc(collection(db, 'log')), { projectId: null, text: 'set up roles and access', by: member.id, name: member.name, at: serverTimestamp() })
      return true
    })
  })
}
