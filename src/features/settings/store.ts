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
  flashcards: boolean
  hour: number
}
export const useReminderPrefs = () => usePersistentState<ReminderPrefs>('reminders', { exams: true, flashcards: true, hour: 8 })
