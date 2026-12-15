/** Firestore waits silently for a connection. For work the person must watch finish, this fails instead. */
export function whileOnline(start, limit = 60_000) {
  return new Promise((resolve, reject) => {
    const stop = () => reject(new Error('offline'))
    if (globalThis.navigator?.onLine === false) return stop()
    const timer = setTimeout(stop, limit)
    globalThis.addEventListener?.('offline', stop)
    start().then(resolve, reject).finally(() => {
      clearTimeout(timer)
      globalThis.removeEventListener?.('offline', stop)
    })
  })
}
