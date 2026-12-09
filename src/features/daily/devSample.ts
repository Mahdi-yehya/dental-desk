import type { Daily, StreakRow } from './api'

/** Only on a local preview without a database: a pretend question of the day. */
const answer = 1
const state: Daily = {
  day: new Date().toISOString().slice(0, 10),
  topic: 'Dental anatomy',
  q: 'Which permanent tooth usually has the longest root?',
  options: ['Maxillary central incisor', 'Maxillary canine', 'Mandibular canine', 'Maxillary first premolar'],
  picked: null, answer: null, why: null, streak: 2, answered: 2, correct: 1, today_players: 4, today_right: 2,
}
export const sample = {
  today: async (): Promise<Daily> => ({ ...state }),
  answer: async (pick: number): Promise<Daily> => {
    Object.assign(state, { picked: pick, answer, why: 'The maxillary canine has the longest root in the permanent dentition.', streak: 3, answered: 3, correct: state.correct + (pick === answer ? 1 : 0), today_players: 5, today_right: 2 + (pick === answer ? 1 : 0) })
    return { ...state }
  },
  board: async (): Promise<StreakRow[]> => [
    { rank: 1, name: 'Sample Student', streak: 5, correct: 4, is_me: false },
    { rank: 2, name: 'Test', streak: state.picked === null ? 2 : 3, correct: state.correct, is_me: true },
    { rank: 3, name: 'Sample Classmate', streak: 1, correct: 0, is_me: false },
  ],
}
