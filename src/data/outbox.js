const KEY = 'np_outbox'
const refused = [] // since the page opened

/** Changes not yet confirmed by the server. They survive closing the app, so a refused one can still be reported. */
export function createOutbox(storage) {
  const list = () => {
    try {
      return JSON.parse(storage.getItem(KEY)) ?? []
    } catch {
      return []
    }
  }
  const store = (items) => {
    try {
      storage.setItem(KEY, JSON.stringify(items))
    } catch {
      // full storage only loses the report, not the change
    }
  }
  const done = (checkPath) => store(list().filter((i) => i.checkPath !== checkPath))
  return {
    list,
    add: (item) => item.checkPath && store([...list(), item]),
    done,
    refuse({ checkPath, label }) {
      refused.push(label)
      done(checkPath)
    },
    refused: () => [...refused],
    /** For the goodbye message when access ends: the refusal may arrive just before it. */
    lost: () => [...refused, ...list().map((i) => i.label)],
  }
}

/** Returns the labels of the listed changes that the server refused. */
export async function settleOutbox(outbox, existsOnServer, items = outbox.list()) {
  const refused = []
  for (const { checkPath, label } of items) {
    let saved
    try {
      saved = await existsOnServer(checkPath)
    } catch {
      break // offline again: keep the rest for next time
    }
    if (!saved) refused.push(label)
    outbox.done(checkPath)
  }
  return refused
}
