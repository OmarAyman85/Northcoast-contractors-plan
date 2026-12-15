import { useData } from '../data/contexts.js'
import Popup from '../ui/Popup.jsx'

export default function Unit({ projectId, unitId, onClose }) {
  const { units } = useData()
  const unit = units[projectId].find((u) => u.id === unitId)
  return <Popup title={unit.title} onClose={onClose} sheet wide />
}
