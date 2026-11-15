/** Pure helpers for Chat: unread threads and rooms, short times, titles, message grouping. Tested in logic.test.ts. */

/** postId → when the student last saw that thread (ISO). */
export type SeenMap = Record<string, string>

/** A thread is unread when someone replied after the student last looked at it. */
export function isUnread(t: { post_id: string; last_reply_at: string | null }, seen: SeenMap) {
  if (!t.last_reply_at) return false
  const s = seen[t.post_id]
  return !s || Date.parse(t.last_reply_at) > Date.parse(s)
}

/** Keeps the seen map small: only threads the student is still in. */
export function pruneSeen(seen: SeenMap, keep: string[]): SeenMap {
  const ids = new Set(keep)
  return Object.fromEntries(Object.entries(seen).filter(([id]) => ids.has(id)))
}

/** "now", "5m", "3h", "yesterday", "3d", "12 Nov", "12 Nov 2025" */
export function timeAgo(iso: string, now = Date.now()) {
  const t = Date.parse(iso)
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86_400) return `${Math.floor(s / 3600)}h`
  const days = Math.floor(s / 86_400)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days}d`
  const d = new Date(t)
  const sameYear = d.getFullYear() === new Date(now).getFullYear()
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** The first line of a post, for lists. */
export function titleOf(body: string, max = 110) {
  const line = body.trim().split('\n').find((l) => l.trim()) ?? ''
  const t = line.trim().replace(/\s+/g, ' ')
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}

/** A room is unread when its latest message came after the student last looked. */
export function roomUnread(last: string | undefined, seen: string | undefined) {
  return !!last && (!seen || Date.parse(last) > Date.parse(seen))
}

export interface MessageMeta {
  /** the first of a run by the same person (show the name) */
  first: boolean
  /** a new day starts here (show the date) */
  day?: string
}

/** For each message: does it start a new day, and is it the first of a run by the same person (within 5 minutes)? */
export function groupMessages(list: { owner_id: string; created_at: string }[], now = Date.now()): MessageMeta[] {
  return list.map((m, i) => {
    const prev = list[i - 1]
    const d = new Date(m.created_at)
    const newDay = !prev || new Date(prev.created_at).toDateString() !== d.toDateString()
    const first = newDay || prev.owner_id !== m.owner_id || Date.parse(m.created_at) - Date.parse(prev.created_at) > 5 * 60_000
    return { first, day: newDay ? dayLabel(d, now) : undefined }
  })
}

function dayLabel(d: Date, now: number) {
  const today = new Date(now)
  const yesterday = new Date(now - 86_400_000)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }) })
}

/** "14:05" */
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
