import { useEffect, useState } from 'react'

export default function ConfirmButton({ label, confirmLabel = 'Tap again to confirm', onConfirm, className = 'chip' }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(timer)
  }, [armed])
  const tap = () => {
    if (armed) onConfirm()
    setArmed(!armed)
  }
  return <button type="button" className={className + (armed ? ' armed' : '')} onClick={tap}>{armed ? confirmLabel : label}</button>
}
