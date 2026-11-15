import { useEffect, useSyncExternalStore } from 'react'
import { reportCount } from '../chat/api'
import { newFeedbackCount } from '../feedback/api'
import { useAdmin } from '../chat/admin'

/** Chat reports plus new feedback waiting, for the dot on the admin's menu item. Admin only; refreshed when the app comes back into view. */
let count = 0
let started = false
const listeners = new Set<() => void>()

export async function refreshReports() {
  try {
    const [r, f] = await Promise.all([reportCount(), newFeedbackCount().catch(() => 0)])
    count = r + f
    listeners.forEach((l) => l())
  } catch {
    // offline: keep the last count
  }
}

export function useReportCount() {
  const { admin } = useAdmin()
  useEffect(() => {
    if (!admin || started) return
    started = true
    refreshReports()
    const onShow = () => document.visibilityState === 'visible' && refreshReports()
    document.addEventListener('visibilitychange', onShow)
  }, [admin])
  const n = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => count,
  )
  return admin ? n : 0
}
