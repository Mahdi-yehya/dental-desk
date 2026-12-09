import type { LeaderRow, QuizResult, QuizRun, QuizSummary } from './api'

/**
 * Only on a local preview without a database (npm run dev with no Supabase keys): a pretend
 * quiz, so the quiz screens can be checked. Never part of the real app's build.
 */
const questions = [
  { q: 'Which cells form enamel?', options: ['Odontoblasts', 'Ameloblasts', 'Cementoblasts', 'Fibroblasts'], answer: 1, why: 'Ameloblasts secrete the enamel matrix.' },
  { q: 'Which tissue is NOT of ectodermal origin?', options: ['Enamel', 'Dentin', 'Oral epithelium', 'Ameloblasts'], answer: 1, why: 'Dentin comes from the dental papilla (ectomesenchyme).' },
  { q: 'Hertwig’s epithelial root sheath forms from…', options: ['Stellate reticulum', 'Inner and outer enamel epithelium', 'Dental follicle', 'Dental papilla'], answer: 1, why: 'The two enamel epithelia meet at the cervical loop.' },
]
const quiz: QuizSummary = {
  id: 'sample', title: 'Sample · Oral Biology', course_code: 'ORBL223', year: 2, questions: questions.length, time_limit_seconds: 300,
  opens_at: new Date().toISOString(), closes_at: null, players: 2, my_status: 'new', my_score: null, my_seconds: null, for_me: true,
}
let started = 0
let result: QuizResult | undefined
const board: LeaderRow[] = [
  { rank: 1, name: 'Sample Student', score: 3, seconds: 151, is_me: false },
  { rank: 2, name: 'Sample Classmate', score: 2, seconds: 201, is_me: false },
]

export const sample = {
  list: async () => [quiz],
  start: async (): Promise<QuizRun> => {
    started ||= Date.now()
    quiz.my_status = 'started'
    return { started_at: new Date(started).toISOString(), deadline: new Date(started + 300_000).toISOString(), now: new Date().toISOString(), questions: questions.map(({ q, options }) => ({ q, options })) }
  },
  submit: async (answers: (number | null)[]): Promise<QuizResult> => {
    const score = questions.filter((q, i) => answers[i] === q.answer).length
    const seconds = (Date.now() - started) / 1000
    board.push({ rank: 0, name: 'You', score, seconds, is_me: true })
    board.sort((a, b) => b.score - a.score || a.seconds - b.seconds).forEach((r, i) => (r.rank = i + 1))
    Object.assign(quiz, { my_status: 'done', my_score: score, my_seconds: seconds, players: board.length })
    result = { score, total: questions.length, seconds, rank: board.find((r) => r.is_me)!.rank, players: board.length, review: questions.map((q, i) => ({ ...q, yours: answers[i] ?? null })) }
    return result
  },
  result: async () => result!,
  board: async () => board,
}
