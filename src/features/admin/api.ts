import { supabase } from '../../lib/supabase'

/**
 * The admin page's data. Every call goes through admin-only database functions or policies
 * (supabase/admin-tools.sql), so a student calling these just gets an error.
 * Never anyone's grades, notes, files, exams or plans.
 */
const db = () => {
  if (!supabase) throw new Error('offline')
  return supabase
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

export interface Overview {
  students: number
  new_week: number
  active_today: number
  active_week: number
  signups: { day: string; count: number }[]
  chat: { day: string; questions: number; replies: number; messages: number }[]
  busiest: { course_code: string; count: number }[]
  reports: number
  muted: number
}

export const overview = async () => check(await db().rpc('admin_overview')) as Overview

export interface Student {
  id: string
  name: string | null
  email: string
  year: number | null
  joined: string
  last_active: string | null
  questions: number
  replies: number
  messages: number
  muted: boolean
  muted_until: string | null
  mute_reason: string | null
  is_admin: boolean
}

export async function students(search: string, offset = 0, limit = 50): Promise<Student[]> {
  const rows = check(await db().rpc('admin_students', { p_search: search.trim() || null, p_limit: limit, p_offset: offset })) as Student[]
  return rows.map((r) => ({ ...r, questions: Number(r.questions), replies: Number(r.replies), messages: Number(r.messages) }))
}

/** until: null = until unmuted */
export async function mute(userId: string, until: Date | null, reason: string) {
  check(await db().rpc('admin_mute', { p_user: userId, p_until: until?.toISOString() ?? null, p_reason: reason.trim() || null }))
}

export async function unmute(userId: string) {
  check(await db().rpc('admin_unmute', { p_user: userId }))
}

// ---- announcements ----

export interface Announcement {
  id: string
  body: string
  ends_at: string | null
  push: boolean
  created_at: string
}

/** Everything that's showing now (for students), or every announcement (for the admin). */
export async function listAnnouncements(): Promise<Announcement[]> {
  return check(await db().from('announcements').select('id, body, ends_at, push, created_at').order('created_at', { ascending: false }).limit(50)) as Announcement[]
}

export async function createAnnouncement(body: string, endsAt: Date | null, push: boolean): Promise<Announcement> {
  return check(await db().from('announcements').insert({ body: body.trim(), ends_at: endsAt?.toISOString() ?? null, push }).select('id, body, ends_at, push, created_at').single()) as Announcement
}

export async function endAnnouncement(id: string) {
  check(await db().from('announcements').update({ ends_at: new Date().toISOString() }).eq('id', id))
}

export async function deleteAnnouncement(id: string) {
  check(await db().from('announcements').delete().eq('id', id))
}

/** Sends the phone notification for an announcement. Returns how many devices got it. */
export async function pushAnnouncement(id: string): Promise<{ sent: number; devices: number }> {
  const { data, error } = await db().functions.invoke('send-reminders', { body: { action: 'announce', announcement_id: id } })
  if (error) throw new Error(error.message)
  return data as { sent: number; devices: number }
}
