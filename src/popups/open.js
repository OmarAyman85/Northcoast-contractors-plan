import { createContext, use } from 'react'

/** open('unit', {...props}) shows one popup in place of the current one. */
export const OpenContext = createContext(() => {})
export const useOpen = () => use(OpenContext)
