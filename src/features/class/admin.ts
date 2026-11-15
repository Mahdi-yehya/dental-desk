import { useEffect, useSyncExternalStore } from 'react'
import { useSync } from '../../lib/sync'
import { checkAdmin, pendingCount } from './api'

/**
 * Whether the signed-in account is the admin, and how many shares are waiting.
 * Checked once per account; the count refreshes when the app comes back into view
 * and after each review.
 */
let state: { userId?: string; admin: boolean; pending: number; checked: boolean } = { admin: false, pending: 0, checked: false }
const listeners = new Set<() => void>()
const set = (patch: Partial<typeof state>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export async function refreshPending() {
  if (!state.admin) return
  try {
    set({ pending: await pendingCount() })
  } catch {
    // offline: keep the last count
  }
}

async function load(userId: string) {
  const admin = await checkAdmin()
  if (state.userId !== userId) return
  set({ admin, checked: true })
  if (admin) refreshPending()
}

export function useAdmin() {
  const { userId } = useSync()
  useEffect(() => {
    if (userId === state.userId) return
    set({ userId, admin: false, pending: 0, checked: !userId })
    if (userId) load(userId)
  }, [userId])
  useEffect(() => {
    const onShow = () => document.visibilityState === 'visible' && refreshPending()
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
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
