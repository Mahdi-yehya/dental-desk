import { defaultSubjects } from '../../data/subjects'
import { usePersistentState } from '../../hooks/usePersistentState'

export interface FocusSettings {
  focus: number
  brk: number
}

export const DEFAULT_FOCUS: FocusSettings = { focus: 25, brk: 5 }

export const useSubjects = () => usePersistentState<string[]>('subjects', defaultSubjects)
export const useFocusSettings = () => usePersistentState<FocusSettings>('focusSettings', DEFAULT_FOCUS)

/** Read by the send-reminders function on Supabase (synced as the "reminders" key). */
export interface ReminderPrefs {
  exams: boolean
  /** an alert when someone replies in a Chat thread you're in */
  chat: boolean
  /** an alert when the admin sends an important announcement */
  announcements: boolean
  /** reminder emails: exams, marks to add, a Sunday summary, one nudge after a quiet week */
  email?: boolean
  /** a 9 am notification with the question of the day, until it's answered */
  daily?: boolean
  hour: number
}
export const useReminderPrefs = () => usePersistentState<ReminderPrefs>('reminders', { exams: true, chat: true, announcements: true, hour: 8 })
