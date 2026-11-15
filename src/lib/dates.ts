import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns'

/** Dates are stored as local "yyyy-MM-dd" keys. */
export const toKey = (d: Date) => format(d, 'yyyy-MM-dd')
export const fromKey = (key: string) => parseISO(key)
export const todayKey = () => toKey(new Date())
export const addDaysKey = (key: string, days: number) => toKey(addDays(fromKey(key), days))
export const daysUntil = (key: string, from = new Date()) => differenceInCalendarDays(fromKey(key), from)

/** Monday = 0 … Sunday = 6 */
export const weekdayIndex = (d: Date) => (d.getDay() + 6) % 7

export function currentWeek(d = new Date()): Date[] {
  const start = startOfWeek(d, { weekStartsOn: 1 })
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function lastNDays(n: number, d = new Date()): Date[] {
  return Array.from({ length: n }, (_, i) => addDays(d, i - (n - 1)))
}

export function greeting(d = new Date()) {
  const h = d.getHours()
  if (h < 5) return 'Up late'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

export function relativeDays(n: number) {
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}
