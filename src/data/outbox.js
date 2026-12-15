const KEY = 'np_outbox'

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
  return {
    list,
    add: (item) => item.checkPath && store([...list(), item]),
    done: (checkPath) => store(list().filter((i) => i.checkPath !== checkPath)),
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
