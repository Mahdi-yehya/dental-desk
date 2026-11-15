/** Pure helpers for Chat: unread threads, short times, titles. Tested in logic.test.ts. */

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

/** Empty options are dropped and the right answer moves with them. undefined when it isn't a valid question. */
export function cleanMcq(options: string[], correct: number | undefined): { options: string[]; correct: number } | undefined {
  const filled = options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o)
  const at = filled.findIndex((x) => x.i === correct)
  if (filled.length < 2 || at < 0) return undefined
  return { options: filled.map((x) => x.o.slice(0, 500)), correct: at }
}
