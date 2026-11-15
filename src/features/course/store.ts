import { useEffect, useReducer } from 'react'
import { usePersistentState } from '../../hooks/usePersistentState'
import { getValue, removeValue, subscribe } from '../../lib/storage'
import type { Course, Semester } from '../../lib/gpa'
import { notesKey, type Note } from './notes'
import { requirementsKey, type Requirement } from './requirements'

export const useNotes = (courseId: string) => usePersistentState<Note[]>(notesKey(courseId), [])
export const useRequirements = (courseId: string) => usePersistentState<Requirement[]>(requirementsKey(courseId), [])

/** Requirements of many courses at once (for Today), kept current as they change. */
export function useRequirementsFor(courseIds: string[]) {
  const [, rerender] = useReducer((x: number) => x + 1, 0)
  const ids = courseIds.join('|')
  useEffect(() => {
    const offs = courseIds.map((id) => subscribe(requirementsKey(id), rerender))
    return () => offs.forEach((off) => off())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids])
  return courseIds.map((courseId) => ({ courseId, reqs: getValue<Requirement[]>(requirementsKey(courseId), []) }))
}

/** The course and the semester it's in. */
export function findCourse(semesters: Semester[], courseId?: string): { course: Course; semester: Semester } | undefined {
  for (const semester of semesters) {
    const course = semester.courses.find((c) => c.id === courseId)
    if (course) return { course, semester }
  }
  return undefined
}

export const updateCourseIn = (semesters: Semester[], next: Course): Semester[] =>
  semesters.map((s) => (s.courses.some((c) => c.id === next.id) ? { ...s, courses: s.courses.map((c) => (c.id === next.id ? next : c)) } : s))

export const removeCourseIn = (semesters: Semester[], courseId: string): Semester[] =>
  semesters.map((s) => ({ ...s, courses: s.courses.filter((c) => c.id !== courseId) }))

/** The storage keys that belong to these courses, besides the semesters list. */
export const courseDataKeys = (courseIds: string[]) => courseIds.flatMap((id) => [notesKey(id), requirementsKey(id)])

/** Forgets a deleted course's notes and requirements (Undo puts them back). */
export const dropCourseData = (courseIds: string[]) => courseDataKeys(courseIds).forEach(removeValue)
