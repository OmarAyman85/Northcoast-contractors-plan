import { useEffect, useRef } from 'react'
import Modal from 'react-bootstrap/Modal'
import { openLayer } from './history.js'
import { Cross } from './icons.jsx'

/** `sheet`: on phones it stays low, so the page behind is visible and usable. `wide`: room for two columns. */
export default function Popup({ title, subtitle, onClose, sheet, wide, children }) {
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
        <div>
          <h2 dir="auto">{title}</h2>
          {subtitle && <div className="sub" dir="auto">{subtitle}</div>}
        </div>
        <button className="ib" type="button" aria-label="Close" onClick={onClose}><Cross /></button>
      </div>
      <div className="pbody">{children}</div>
    </Modal>
  )
}
