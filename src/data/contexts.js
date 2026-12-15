import { createContext, use } from 'react'

export const SessionContext = createContext(null)
export const DataContext = createContext(null)
export const ToastContext = createContext(() => {})

export const useSession = () => use(SessionContext)
export const useData = () => use(DataContext)
export const useToast = () => use(ToastContext)

/** Runs a change and shows its message if it is not allowed. Returns true when it went through. */
export function useRun() {
  const toast = useToast()
  return (change) => {
    try {
      change()
      return true
    } catch (e) {
      toast(e.message)
      return false
    }
  }
}
