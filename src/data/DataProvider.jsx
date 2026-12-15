import { useEffect, useMemo, useRef, useState } from 'react'
import { collection, doc, getDocFromServer, limit, onSnapshot, orderBy, query, waitForPendingWrites, where } from 'firebase/firestore'
import { db } from './firebase.js'
import { makeActions } from './actions.js'
import { createOutbox, settleOutbox } from './outbox.js'
import { DataContext, useData, useToast } from './contexts.js'

const toList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))
const byName = (a, b) => (a.name ?? '').localeCompare(b.name ?? '')
const outbox = createOutbox(localStorage)
const LIVE = ['units', 'works', 'trades']

/** Live list while mounted. `key` names the query; a null key listens to nothing. */
function useLive(key, makeQuery) {
  const [got, setGot] = useState({})
  useEffect(() => {
    if (!key) return
    return onSnapshot(makeQuery(), (snap) => setGot({ key, list: toList(snap) }), () => setGot({ key, list: [] }))
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return got.key === key ? got.list : undefined
}

function useProjectParts(ids) {
  const [parts, setParts] = useState({ units: {}, works: {}, trades: {} })
  const key = ids.join()
  useEffect(() => {
    const stops = ids.flatMap((id) =>
      LIVE.map((part) =>
        onSnapshot(
          collection(db, 'projects', id, part),
          (snap) => {
            const list = toList(snap)
            if (part === 'trades') list.sort((a, b) => a.order - b.order)
            if (part === 'units') list.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
            setParts((old) => ({ ...old, [part]: { ...old[part], [id]: list } }))
          },
          () => {},
        ),
      ),
    )
    return () => stops.forEach((stop) => stop())
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return parts
}

const permissions = (member, projects) => {
  const admin = member.role === 'admin'
  const listed = (p, field) => !!projects.find((x) => x.id === p)?.[field]?.includes(member.id)
  const edit = (p) => admin || (member.role === 'manager' && listed(p, 'managers'))
  const tick = (p) => edit(p) || (member.role === 'supervisor' && listed(p, 'supervisors'))
  return { admin, edit, tick, comment: tick, contractors: admin || member.role === 'manager' }
}

/** Whether the server is really answering, which a Wi-Fi connection alone does not say. null: not known yet. */
function useServer() {
  const [answers, setAnswers] = useState(null)
  useEffect(() => {
    const timer = setTimeout(() => setAnswers((old) => old ?? false), 10_000)
    const stop = onSnapshot(
      collection(db, 'projects'),
      { includeMetadataChanges: true },
      (snap) => setAnswers((old) => (snap.metadata.fromCache ? old && false : true)),
      () => {},
    )
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [])
  return answers
}

export const readyProjects = (projects, parts) => projects.filter(({ id }) => LIVE.every((part) => parts[part][id]))

export function DataProvider({ member, children }) {
  const toast = useToast()
  const projects = useLive('projects', () => collection(db, 'projects'))
  const contractors = useLive('contractors', () => collection(db, 'contractors'))
  const ids = (projects ?? []).map((p) => p.id)
  const parts = useProjectParts(ids)
  const [network, setNetwork] = useState(navigator.onLine)
  const server = useServer()
  const online = network && server
  const [waiting, setWaiting] = useState(true)
  const round = useRef(0)
  const current = useRef(null)

  const settle = useRef(() => {
    const mine = ++round.current
    setWaiting(true)
    waitForPendingWrites(db).then(() => mine === round.current && setWaiting(false), () => {})
  }).current

  useEffect(() => {
    const update = () => setNetwork(navigator.onLine)
    addEventListener('online', update)
    addEventListener('offline', update)
    return () => {
      removeEventListener('online', update)
      removeEventListener('offline', update)
    }
  }, [])

  // changes left from the last time the app was open; tried again whenever the connection returns
  const left = useRef(null)
  left.current ??= { items: outbox.list(), busy: false }
  useEffect(() => void settle(), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const job = left.current
    if (!online || job.busy || !job.items.length) return
    job.busy = true
    waitForPendingWrites(db)
      .then(() => settleOutbox(outbox, async (path) => (await getDocFromServer(doc(db, path))).exists(), job.items))
      .then((refused) => refused.forEach((label) => toast(`Not saved: ${label}`)), () => {})
      .finally(() => {
        const still = new Set(outbox.list().map((i) => i.checkPath))
        job.items = job.items.filter((i) => still.has(i.checkPath))
        job.busy = false
      })
  }, [online]) // eslint-disable-line react-hooks/exhaustive-deps

  current.current = { projects: projects ?? [], contractors: contractors ?? [], ...parts }
  const actions = useMemo(
    () =>
      makeActions({
        db,
        member,
        data: () => current.current,
        onCommit({ checkPath, label, promise }) {
          outbox.add({ checkPath, label })
          settle()
          promise.then(
            () => outbox.done(checkPath),
            () => {
              outbox.refuse({ checkPath, label })
              toast(`Not saved: ${label}`)
            },
          )
        },
      }),
    [member.id, member.name], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // wait for everything once; a project added later joins when it is complete, without resetting the screen
  const shown = readyProjects(projects ?? [], parts)
  const started = useRef(false)
  if (projects && contractors && shown.length === projects.length) started.current = true
  const value = {
    ...parts,
    member,
    projects: shown.sort(byName),
    contractors: [...(contractors ?? [])].sort(byName),
    can: permissions(member, projects ?? []),
    actions,
    online,
    waiting,
    useComments,
    useChat,
    useLog,
    useMembers,
    useImage,
  }
  return started.current ? <DataContext value={value}>{children}</DataContext> : <p className="empty loading">Loading projects…</p>
}

const useComments = (projectId, unitId) =>
  useLive(`comments/${projectId}/${unitId}`, () => query(collection(db, 'projects', projectId, 'comments'), where('unitId', '==', unitId)))?.sort((a, b) => a.at - b.at)

const useChat = () => useLive('chat', () => query(collection(db, 'chat'), orderBy('at', 'desc'), limit(100)))?.toReversed()

function useLog() {
  const { member, can } = useData()
  return useLive('log/' + can.admin, () =>
    query(collection(db, 'log'), ...(can.admin ? [] : [where('by', '==', member.id)]), orderBy('at', 'desc'), limit(100)))
}

const useMembers = () => useLive('members', () => collection(db, 'members'))?.sort(byName)

/** A picture as a data URL; null when there is none, undefined while loading. */
function useImage(projectId, slot) {
  const [got, setGot] = useState({})
  const key = `${projectId}/${slot}`
  useEffect(
    () => onSnapshot(doc(db, 'projects', projectId, 'images', slot), (s) => setGot({ key, data: s.data()?.data ?? null }), () => setGot({ key, data: null })),
    [key], // eslint-disable-line react-hooks/exhaustive-deps
  )
  return got.key === key ? got.data : undefined
}
