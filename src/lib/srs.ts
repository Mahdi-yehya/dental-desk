import { addDaysKey } from './dates'

/** Simplified SM-2 spaced repetition. */
export type Rating = 'again' | 'hard' | 'good' | 'easy'

export interface SrsState {
  ease: number
  /** days until next review */
  interval: number
  reps: number
  /** yyyy-MM-dd */
  due: string
}

export const RATINGS: Rating[] = ['again', 'hard', 'good', 'easy']

export const newSrs = (today: string): SrsState => ({ ease: 2.5, interval: 0, reps: 0, due: today })

export function review(s: SrsState, rating: Rating, today: string): SrsState {
  let { ease, interval, reps } = s
  switch (rating) {
    case 'again':
      reps = 0
      interval = 0
      ease = Math.max(1.3, ease - 0.2)
      break
    case 'hard':
      interval = reps === 0 ? 1 : Math.max(interval + 1, Math.round(interval * 1.2))
      ease = Math.max(1.3, ease - 0.15)
      reps += 1
      break
    case 'good':
      interval = reps === 0 ? 1 : reps === 1 ? 3 : Math.max(interval + 1, Math.round(interval * ease))
      reps += 1
      break
    case 'easy':
      interval = reps === 0 ? 4 : Math.max(interval + 2, Math.round(interval * ease * 1.3))
      ease = ease + 0.15
      reps += 1
      break
  }
  return { ease: Math.round(ease * 100) / 100, interval, reps, due: addDaysKey(today, interval) }
}

export const isDue = (s: SrsState, today: string) => s.due <= today

export function intervalLabel(days: number) {
  if (days === 0) return 'now'
  if (days < 30) return `${days}d`
  if (days < 365) return `${Math.round(days / 30)}mo`
  return `${(days / 365).toFixed(1)}y`
}
