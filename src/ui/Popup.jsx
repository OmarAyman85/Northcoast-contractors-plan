import { createContext, useContext, useEffect, useRef } from 'react'
import Modal from 'react-bootstrap/Modal'
import { openLayer } from './history.js'
import { Back, Cross } from './icons.jsx'

const Inside = createContext(false)

/** A popup opened from another takes its place (theme.css hides the one below) and leads back to it.
 * `sheet`: on phones it stays low, so the page behind is visible and usable. `wide`: room for two columns. */
export default function Popup({ title, subtitle, onClose, sheet, wide, children }) {
  const inside = useContext(Inside)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => openLayer(() => close.current()), [])
  return (
    <Modal
      show
      onHide={onClose}
      animation={false}
      enforceFocus={!sheet}
      aria-label={title}
      className={sheet ? 'low' : ''}
      backdropClassName={sheet ? 'low' : ''}
      dialogClassName={wide ? 'wide' : ''}
    >
      <div className="ph2">
        {inside && <button className="ib" type="button" aria-label="Back" onClick={onClose}><Back /></button>}
        <div>
          <h2 dir="auto">{title}</h2>
          {subtitle && <div className="sub" dir="auto">{subtitle}</div>}
        </div>
        {!inside && <button className="ib" type="button" aria-label="Close" onClick={onClose}><Cross /></button>}
      </div>
      <div className="pbody"><Inside value={true}>{children}</Inside></div>
    </Modal>
  )
}
