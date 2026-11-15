import { useEffect, useSyncExternalStore } from 'react'
import { usePersistentState } from '../../hooks/usePersistentState'
import { getValue, setValue } from '../../lib/storage'
import { useSync } from '../../lib/sync'
import { myThreads, type Thread } from './api'
import { isUnread, pruneSeen, type SeenMap } from './logic'

/**
 * The threads a student is in (asked or replied) and which have new replies.
 * "Seen" times are synced with the account, so reading on the phone clears the dot on the laptop.
 * Refreshes when the app comes back into view, every 90 s while open, and after each post or reply.
 */
const SEEN = 'chatSeen'
let state: { userId?: string; threads: Thread[]; loaded: boolean } = { threads: [], loaded: false }
const listeners = new Set<() => void>()
const set = (patch: Partial<typeof state>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export async function refreshThreads() {
  if (!state.userId) return
  try {
    const threads = await myThreads()
    set({ threads, loaded: true })
    const seen = getValue<SeenMap>(SEEN, {})
    const pruned = pruneSeen(seen, threads.map((t) => t.post_id))
    if (Object.keys(pruned).length !== Object.keys(seen).length) setValue(SEEN, pruned)
  } catch {
    // offline: keep what we have
  }
}

/** Marks a thread read up to now (or up to a given time, e.g. a reply just sent). */
export function markSeen(postId: string, at = new Date().toISOString()) {
  const seen = getValue<SeenMap>(SEEN, {})
  if (seen[postId] && Date.parse(seen[postId]) >= Date.parse(at)) return
  setValue(SEEN, { ...seen, [postId]: at })
}

let timer: ReturnType<typeof setInterval> | undefined

export function useThreads() {
  const { userId } = useSync()
  const [seen] = usePersistentState<SeenMap>(SEEN, {})
  useEffect(() => {
    if (userId === state.userId) return
    set({ userId, threads: [], loaded: false })
    if (userId) refreshThreads()
  }, [userId])
  useEffect(() => {
    const onShow = () => document.visibilityState === 'visible' && refreshThreads()
    document.addEventListener('visibilitychange', onShow)
    if (!timer) timer = setInterval(() => document.visibilityState === 'visible' && refreshThreads(), 90_000)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => state,
  )
  const unread = s.threads.filter((t) => isUnread(t, seen))
  return { threads: s.threads, loaded: s.loaded, unread, seen }
}
