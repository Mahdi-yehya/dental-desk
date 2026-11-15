import { useSyncExternalStore } from 'react'

/** Whether the grades assistant is open, so any page (or the + menu) can open it. */
let assistantOpen = false
const listeners = new Set<() => void>()
const set = (v: boolean) => {
  assistantOpen = v
  listeners.forEach((l) => l())
}

export const openAssistant = () => set(true)
export const closeAssistant = () => set(false)
export const useAssistantOpen = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => assistantOpen,
  )
