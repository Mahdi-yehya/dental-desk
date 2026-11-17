import { supabase } from '../../lib/supabase'

/**
 * Quiz challenges (supabase/quizzes.sql). The server keeps the answers until a student hands in,
 * times every try itself, and allows one try each.
 */
const db = () => {
  if (!supabase) throw new Error('Quizzes need an internet connection')
  return supabase
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

export type QuizStatus = 'new' | 'started' | 'expired' | 'done'

export interface QuizSummary {
  id: string
  title: string
  course_code: string | null
  year: number | null
  questions: number
  time_limit_seconds: number
  opens_at: string
  closes_at: string | null
  players: number
  my_status: QuizStatus
  my_score: number | null
  my_seconds: number | null
  /** the student takes this course (or, with no courses set up, is in its year): show the card and pop-up */
  for_me: boolean
}

export interface QuizRun {
  started_at: string
  deadline: string
  /** the server's clock when it answered, to correct a phone whose clock is off */
  now: string
  questions: { q: string; options: string[] }[]
}

export interface QuizResult {
  score: number
  total: number
  seconds: number
  rank: number
  players: number
  late?: boolean
  review: { q: string; options: string[]; answer: number; why?: string; yours: number | null }[]
}

export interface LeaderRow {
  rank: number
  name: string
  score: number
  seconds: number
  is_me: boolean
}

// a local preview with no database gets a pretend quiz (devSample.ts); the real build never does
const preview = import.meta.env.DEV && !supabase ? import('./devSample').then((m) => m.sample) : undefined

export const listQuizzes = async () => (preview ? (await preview).list() : (check(await db().rpc('quiz_list')) as QuizSummary[]))
export const startQuiz = async (id: string) => (preview ? (await preview).start() : (check(await db().rpc('quiz_start', { p_quiz: id })) as QuizRun))
export const submitQuiz = async (id: string, answers: (number | null)[]) =>
  preview ? (await preview).submit(answers) : (check(await db().rpc('quiz_submit', { p_quiz: id, p_answers: answers })) as QuizResult)
export const quizResult = async (id: string) => (preview ? (await preview).result() : (check(await db().rpc('quiz_result', { p_quiz: id })) as QuizResult))
export const leaderboard = async (id: string) => (preview ? (await preview).board() : (check(await db().rpc('quiz_leaderboard', { p_quiz: id })) as LeaderRow[]))

/** 254.3 → "4:14" */
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
