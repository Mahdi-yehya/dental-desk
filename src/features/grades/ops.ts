import type { Assessment, Course } from '../../lib/gpa'
import { coursePercent } from '../../lib/gpa'
import { SERIES } from './assistant/parse'

/** The kinds of marks offered as one-tap choices. */
export const MARK_KINDS = ['Quiz', 'Midterm', 'Final', 'Practical', 'Lab', 'Assignment'] as const

/** "Quiz" becomes "Quiz 3" when Quiz 1 and 2 exist; one-off kinds stay as they are. */
export function nextMarkName(course: Course, kind: string, editingId?: string) {
  const name = kind.trim()
  if (!SERIES.has(name)) return name
  const count = (course.assessments ?? []).filter((a) => a.id !== editingId && a.name.startsWith(name)).length
  return `${name} ${count + 1}`
}

export const upsertMark = (course: Course, mark: Assessment): Course => {
  const marks = course.assessments ?? []
  const exists = marks.some((a) => a.id === mark.id)
  return { ...course, mode: 'marks', assessments: exists ? marks.map((a) => (a.id === mark.id ? mark : a)) : [...marks, mark] }
}

export const removeMark = (course: Course, id: string): Course => ({ ...course, assessments: (course.assessments ?? []).filter((a) => a.id !== id) })

/** The course percentage if this mark were saved (for the live preview). */
export const previewPercent = (course: Course, mark: Assessment) => coursePercent(upsertMark(course, mark))

/** "Quiz 2" → "Quiz", "Midterm" → "Midterm" (to pre-select the kind when editing). */
export const kindOf = (name: string) => MARK_KINDS.find((k) => name === k || name.startsWith(`${k} `))

/** The "out of" values to offer: the last one used for this kind first. */
export function suggestedMaxes(course: Course, kind?: string) {
  const marks = course.assessments ?? []
  const last = [...marks].reverse().find((a) => (kind ? a.name.startsWith(kind) : true))?.max
  return [...new Set([last, 10, 20, 30, 50, 100].filter((n): n is number => !!n))].slice(0, 6)
}

/** The total this kind of mark was out of last time, if there's a last time. */
export function usualMax(course: Course, kind?: string) {
  return [...(course.assessments ?? [])].reverse().find((a) => (kind ? a.name.startsWith(kind) : true))?.max
}

/** The course after `id` that takes marks, for "Next: …" after saving a mark. None after the last one. */
export function nextMarksCourse(courses: Course[], id?: string): Course | undefined {
  const i = courses.findIndex((c) => c.id === id)
  if (i < 0) return undefined
  return courses.slice(i + 1).find((c) => c.mode === 'marks')
}
