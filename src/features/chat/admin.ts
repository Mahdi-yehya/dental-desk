import { useEffect, useSyncExternalStore } from 'react'
import { useSync } from '../../lib/sync'
import { checkAdmin } from './api'

/** Whether the signed-in account is the admin, and whether that's been checked yet. Checked once per account. */
let state: { userId?: string; admin: boolean; checked: boolean } = { admin: false, checked: false }
const listeners = new Set<() => void>()
const set = (patch: Partial<typeof state>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

async function load(userId: string) {
  const admin = await checkAdmin()
  if (state.userId !== userId) return
  set({ admin, checked: true })
}

export function useAdmin() {
  const { userId } = useSync()
  useEffect(() => {
    if (userId === state.userId) return
    set({ userId, admin: false, checked: !userId })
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
