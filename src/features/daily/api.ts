import { supabase } from '../../lib/supabase'

/** Question of the day (supabase/daily.sql). The answer stays on the server until the student picks. */
export interface Daily {
  day: string
  topic: string | null
  q: string
  options: string[]
  picked: number | null
  answer: number | null
  why: string | null
  streak: number
  answered: number
  correct: number
  today_players: number
  today_right: number
}

export interface StreakRow {
  rank: number
  name: string
  streak: number
  correct: number
  is_me: boolean
}

export interface AdminDailyDay {
  day: string
  topic: string | null
  q: string
  options: string[]
  answer: number
  players: number
  right: number
  answers: { name: string; email: string; picked: number; correct: boolean; answered_at: string; streak: number }[]
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

// a local preview with no database gets a pretend question (devSample.ts); the real build never does
const preview = import.meta.env.DEV && !supabase ? import('./devSample').then((m) => m.sample) : undefined

export const dailyToday = async () => (preview ? (await preview).today() : (check(await supabase!.rpc('daily_today')) as Daily | null))
export const dailyAnswer = async (pick: number) => (preview ? (await preview).answer(pick) : (check(await supabase!.rpc('daily_answer', { p_pick: pick })) as Daily))
export const dailyBoard = async () => (preview ? (await preview).board() : (check(await supabase!.rpc('daily_board')) as StreakRow[]))
export const adminDaily = async () => check(await supabase!.rpc('admin_daily')) as AdminDailyDay[]
