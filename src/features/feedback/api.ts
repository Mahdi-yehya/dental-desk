import { supabase } from '../../lib/supabase'
import type { FeedbackKind } from '../../data/feedback'

export interface Feedback {
  id: string
  kind: FeedbackKind
  body: string
  device: string | null
  status: 'new' | 'done'
  created_at: string
}

export interface AdminFeedback extends Feedback {
  name: string | null
  email: string
}

const db = () => {
  if (!supabase) throw new Error('offline')
  return supabase
}
function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

/** Just the kind of device, never more ("iPhone", "Android", "Computer"). */
export function deviceKind() {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  if (/iPhone|iPod/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad'
  if (/Android/.test(ua)) return 'Android'
  return 'Computer'
}

export async function sendFeedback(kind: FeedbackKind, body: string) {
  const res = await db().from('feedback').insert({ kind, body: body.trim().slice(0, 2000), device: deviceKind() })
  if (res.error) throw new Error(/Too much feedback/.test(res.error.message) ? 'limit' : res.error.message)
}

/** The student's own feedback (the database only returns theirs). */
export async function myFeedback(me: string): Promise<Feedback[]> {
  return check(await db().from('feedback').select('id, kind, body, device, status, created_at').eq('user_id', me).order('created_at', { ascending: false }).limit(20)) as Feedback[]
}

// ---- admin ----

export async function adminFeedback(status?: 'new' | 'done'): Promise<AdminFeedback[]> {
  return check(await db().rpc('admin_feedback', { p_status: status ?? null })) as AdminFeedback[]
}

export async function markFeedback(id: string, status: 'new' | 'done') {
  check(await db().from('feedback').update({ status }).eq('id', id))
}

export async function deleteFeedback(id: string) {
  check(await db().from('feedback').delete().eq('id', id))
}

export async function newFeedbackCount(): Promise<number> {
  const res = await db().from('feedback').select('id', { count: 'exact', head: true }).eq('status', 'new')
  if (res.error) throw new Error(res.error.message)
  return res.count ?? 0
}
