/**
 * Which reminders a student should get today. Pure logic, shared by the Supabase
 * function (Deno) and the app's tests (Vitest), so the rules are tested.
 */
export interface ReminderPrefs {
  exams: boolean
  flashcards: boolean
  /** local hour, 0–23, when the daily reminders go out */
  hour: number
}

export const DEFAULT_PREFS: ReminderPrefs = { exams: true, flashcards: true, hour: 8 }

export interface Reminder {
  /** unique per student, so each reminder is only ever sent once */
  key: string
  title: string
  body: string
  url: string
}

interface Exam {
  id: string
  title: string
  subject?: string
  date: string
}
interface Card {
  srs?: { due?: string }
}

const isDeleted = (v: unknown) => typeof v === 'object' && v !== null && (v as { $deleted?: boolean }).$deleted === true

/** Days from `today` to `date`, both "yyyy-MM-dd". */
export function daysBetween(today: string, date: string) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
}

/** "yyyy-MM-dd" and the hour (0–23) right now in a time zone, e.g. Asia/Beirut. */
export function localNow(timeZone: string, now = new Date()) {
  const safe = (() => {
    try {
      new Intl.DateTimeFormat('en', { timeZone }).format(now)
      return timeZone
    } catch {
      return 'Asia/Beirut'
    }
  })()
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: safe, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: safe, hour: '2-digit', hourCycle: 'h23' }).format(now))
  return { date, hour }
}

const EXAM_STEPS: Record<number, (t: string) => string> = {
  7: (t) => `${t} is in a week`,
  3: (t) => `${t} is in 3 days`,
  1: (t) => `${t} is tomorrow`,
  0: (t) => `${t} is today. You’ve got this.`,
}

export function remindersFor(
  data: { exams?: unknown; cards?: unknown; reminders?: unknown },
  today: string,
): Reminder[] {
  const prefs: ReminderPrefs = { ...DEFAULT_PREFS, ...(isDeleted(data.reminders) ? {} : ((data.reminders as Partial<ReminderPrefs>) ?? {})) }
  const out: Reminder[] = []

  if (prefs.exams && Array.isArray(data.exams)) {
    for (const e of data.exams as Exam[]) {
      if (!e?.date || !e.title) continue
      const d = daysBetween(today, e.date)
      const text = EXAM_STEPS[d]
      if (!text) continue
      out.push({
        key: `exam:${e.id}:${e.date}:${d}`,
        title: text(e.title),
        body: e.subject ? `${e.subject}. Open your countdown and focus timer.` : 'Open your countdown and focus timer.',
        url: '/exams',
      })
    }
  }

  if (prefs.flashcards && Array.isArray(data.cards)) {
    const due = (data.cards as Card[]).filter((c) => c?.srs?.due && c.srs.due <= today).length
    if (due > 0) {
      out.push({
        key: `cards:${today}`,
        title: `${due} flashcard${due === 1 ? '' : 's'} to review today`,
        body: 'A few minutes now saves hours before the exam.',
        url: '/flashcards/all/study',
      })
    }
  }
  return out
}

/** The reminder settings, for checking the hour. */
export function prefsFrom(reminders: unknown): ReminderPrefs {
  return { ...DEFAULT_PREFS, ...(isDeleted(reminders) || !reminders ? {} : (reminders as Partial<ReminderPrefs>)) }
}
