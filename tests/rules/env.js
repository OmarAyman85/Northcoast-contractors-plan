import { readFileSync } from 'node:fs'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, Timestamp } from 'firebase/firestore'

export const people = {
  admin: 'admin@example.com',
  manager: 'manager@example.com',
  otherManager: 'other@example.com',
  supervisor: 'super@example.com',
  otherSupervisor: 'super2@example.com',
  off: 'off@example.com',
}

export const startEnv = () =>
  initializeTestEnvironment({
    projectId: 'demo-northcoast',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })

export const dbFor = (env, email, token = {}) =>
  env.authenticatedContext(token.uid ?? 'uid-' + email, { email }).firestore()

export const past = Timestamp.fromMillis(1700000000000)

export async function seed(env) {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    const put = (path, data) => setDoc(doc(db, path), data)
    const member = (email, name, role, active = true) => put('members/' + email, { uid: 'uid-' + email, name, role, active })
    await member(people.admin, 'Admin', 'admin')
    await member(people.manager, 'Manager', 'manager')
    await member(people.otherManager, 'Other', 'manager')
    await member(people.supervisor, 'Super', 'supervisor')
    await member(people.otherSupervisor, 'Super2', 'supervisor')
    await member(people.off, 'Off', 'manager', false)
    await put('contractors/c1', { name: 'Ann' })
    await put('projects/p1', {
      name: 'One', description: '', unitWord: 'villa', planWidth: 700, planHeight: 400,
      managers: [people.manager, people.off], supervisors: [people.supervisor],
    })
    await put('projects/p1/images/plan', { data: 'x' })
    await put('projects/p1/units/u1', { label: '1A', building: '', title: '1A', rect: { x: 0, y: 0, w: 9, h: 9 }, mock: false, pm: [], sup: [] })
    await put('projects/p1/trades/t1', { name: 'Plastering', weight: 1, order: 0 })
    await put('projects/p1/works/w1', {
      unitId: 'u1', tradeId: 't1', step: '', order: 0, contractorIds: ['c1'], done: false, start: null,
      deadline: '2026-12-20', postponed: 0, note: '', updatedBy: people.admin, updatedAt: past,
    })
    await put('projects/p1/comments/m1', { unitId: 'u1', tradeId: null, by: people.supervisor, name: 'Super', text: 'hi', at: past })
    await put('log/l1', { projectId: 'p1', by: people.manager, name: 'Manager', text: 'did', at: past })
    await put('chat/h1', { by: people.manager, name: 'Manager', text: 'hello', at: past })
  })
}
