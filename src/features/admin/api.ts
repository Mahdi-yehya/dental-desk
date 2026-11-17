import { supabase } from '../../lib/supabase'
import type { Semester } from '../../lib/gpa'

/**
 * The admin page's data. Every call goes through admin-only database functions or policies
 * (supabase/admin-tools.sql), so a student calling these just gets an error.
 * The admin can see each student's courses and marks, and their time in the app (the privacy page says so).
 * Never their notes, files, exams, to-dos or Chat drafts.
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
  /** courses set up across all semesters */
  courses: number
  seconds_total: number
  seconds_week: number
}

export async function students(search: string, offset = 0, limit = 50): Promise<Student[]> {
  const rows = check(await db().rpc('admin_students', { p_search: search.trim() || null, p_limit: limit, p_offset: offset })) as Student[]
  return rows.map((r) => ({ ...r, questions: Number(r.questions), replies: Number(r.replies), messages: Number(r.messages), courses: Number(r.courses), seconds_total: Number(r.seconds_total), seconds_week: Number(r.seconds_week) }))
}

export interface StudentDetail {
  semesters: Semester[]
  /** the last 30 days, oldest first */
  days: { day: string; seconds: number }[]
  days_active: number
  seconds_total: number
}

/** One student's semesters (courses and marks) and time in the app. */
export async function studentDetail(id: string): Promise<StudentDetail> {
  const d = check(await db().rpc('admin_student_detail', { p_user: id })) as StudentDetail
  return { ...d, semesters: Array.isArray(d.semesters) ? d.semesters : [], days_active: Number(d.days_active), seconds_total: Number(d.seconds_total) }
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

// ---- quizzes ----
export interface AdminQuiz {
  id: string
  title: string
  course_code: string | null
  year: number | null
  questions: number
  time_limit_seconds: number
  opens_at: string
  closes_at: string | null
  published: boolean
  /** students the quiz is for (who got the card and the email) */
  invited: number
  played: number
  /** started and not handed in yet */
  started: number
  avg_score: number | null
  best_score: number | null
  fastest: number | null
}

export interface AdminQuizDetail {
  questions: { q: string; options: string[]; answer: number; right: number; picks: number[] }[]
  attempts: { name: string; email: string; score: number | null; seconds: number | null; started_at: string; finished_at: string | null; answers: (number | null)[] | null }[]
}

export const adminQuizzes = async () => check(await db().rpc('admin_quizzes')) as AdminQuiz[]
export const adminQuizDetail = async (id: string) => check(await db().rpc('admin_quiz_detail', { p_quiz: id })) as AdminQuizDetail
