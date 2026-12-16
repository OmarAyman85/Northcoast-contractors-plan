import { useEffect, useId, useRef, useState } from 'react'
import { useData, useRun } from '../data/contexts.js'

/** Keeps what is being typed until it is saved, so live updates never overwrite it. Closing the popup also saves. */
function useDraft(value, save) {
  const [draft, setDraft] = useState(null)
  const latest = useRef({})
  latest.current = { value, save, draft }
  const commit = () => {
    const { value, save, draft } = latest.current
    latest.current.draft = null
    setDraft(null)
    if (draft !== null && draft !== value) save(draft)
  }
  useEffect(() => () => commit(), []) // eslint-disable-line react-hooks/exhaustive-deps
  return { shown: draft ?? value, setDraft, commit }
}

export function SavedInput({ value, onSave, ...rest }) {
  const { shown, setDraft, commit } = useDraft(String(value), onSave)
  return <input dir="auto" {...rest} value={shown} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
}

const realDate = (text) => text >= '2000-01-01'

/** onSave receives YYYY-MM-DD or null, once the field is left: pickers pass over other dates on the way, and a later one would count as postponed. */
export function DateInput({ label, value, onSave }) {
  const id = useId()
  const { shown, setDraft, commit } = useDraft(value ?? '', (text) => (text === '' || realDate(text)) && onSave(text || null))
  const leave = (e) => (e.target.validity.badInput ? setDraft(null) : commit())
  return (
    <label className="fl" htmlFor={id}>
      <span>{label}</span>
      <input id={id} type="date" value={shown} onChange={(e) => setDraft(e.target.value)} onBlur={leave} />
    </label>
  )
}

/** One line of text and a button. Keeps the text when onAdd returns false. */
export function AddRow({ label, placeholder, button = '+ Add', onAdd, maxLength = 100 }) {
  const [text, setText] = useState('')
  const add = () => text.trim() && onAdd(text.trim()) !== false && setText('')
  return (
    <div className="addrow">
      <input dir="auto" aria-label={label} placeholder={placeholder} maxLength={maxLength} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      <button className="send" type="button" onClick={add}>{button}</button>
    </div>
  )
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function ContractorInput({ ids, contractors, onChange, onNew }) {
  const id = useId()
  const people = ids.map((c) => contractors.find((x) => x.id === c)).filter(Boolean)
  const { shown, setDraft, commit } = useDraft('', (text) => {
    if (!text.trim()) return
    const found = contractors.find((c) => same(c.name, text))
    const chosen = found?.id ?? onNew(text.trim())
    if (chosen && !ids.includes(chosen)) onChange([...ids, chosen])
  })
  return (
    <div className="fl">
      <label htmlFor={id}>Contractor</label>
      {people.length > 0 && (
        <div className="ulist">
          {people.map((c) => (
            <span className="chip" key={c.id}>
              <bdi>{c.name}</bdi>
              <button className="lk" type="button" aria-label={'Remove ' + c.name} onClick={() => onChange(ids.filter((x) => x !== c.id))}>×</button>
            </span>
          ))}
        </div>
      )}
      <input id={id} dir="auto" list={id + 'l'} autoComplete="off" maxLength={100} placeholder={people.length ? 'Add another' : 'Contractor name'}
        value={shown} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
      <datalist id={id + 'l'}>{contractors.filter((c) => !ids.includes(c.id)).map((c) => <option key={c.id} value={c.name} />)}</datalist>
    </div>
  )
}

/** Where a person's calendar goes; admins only. */
export function GmailField({ kind, person, value = '' }) {
  const { actions } = useData()
  const run = useRun()
  return (
    <label className="fl gm">
      <span>Gmail for the calendar</span>
      <SavedInput dir="ltr" type="text" inputMode="email" autoCapitalize="none" autoComplete="off" spellCheck="false" maxLength={254}
        aria-label={`Gmail for ${person.name}’s calendar`} value={value} onSave={(text) => run(() => actions.setGmail(kind, person, text))} />
    </label>
  )
}
