import { useEffect, useSyncExternalStore } from 'react'
import { useSync } from '../../lib/sync'
import { checkAdmin } from './api'

/** Whether the signed-in account is the admin (who can remove anyone's shares). Checked once per account. */
let state: { userId?: string; admin: boolean } = { admin: false }
const listeners = new Set<() => void>()
const set = (patch: Partial<typeof state>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

async function load(userId: string) {
  const admin = await checkAdmin()
  if (state.userId !== userId) return
  set({ admin })
}

export function useAdmin() {
  const { userId } = useSync()
  useEffect(() => {
    if (userId === state.userId) return
    set({ userId, admin: false })
    if (userId) load(userId)
  }, [userId])
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => state,
  )
}
