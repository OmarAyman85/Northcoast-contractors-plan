import { Check } from './icons.jsx'

export default function Tick({ name, done, onClick }) {
  return (
    <button className="ck" type="button" aria-pressed={done} aria-label={`${done ? 'Reopen' : 'Mark done'}: ${name}`} onClick={onClick}>
      <span className={'bx' + (done ? ' d pop' : '')}>{done && <Check />}</span>
    </button>
  )
}
