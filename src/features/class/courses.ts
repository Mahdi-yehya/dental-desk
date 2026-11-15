import { codedCourses } from '../../data/curriculum'
import type { Semester } from '../../lib/gpa'

export interface CodedCourse {
  code: string
  title: string
}

const norm = (s: string) => s.trim().toLowerCase()
export const cleanCode = (s: string) => s.replace(/\s+/g, '').toUpperCase()
export const isCode = (s: string) => /^[A-Z]{2,5}[0-9]{3}$/.test(cleanCode(s))

/** The student's own coded courses (latest semester first), then the rest of the study plan. */
export function courseOptions(semesters: Semester[]): { mine: CodedCourse[]; all: CodedCourse[] } {
  const seen = new Set<string>()
  const mine: CodedCourse[] = []
  for (const s of [...semesters].reverse()) {
    for (const c of s.courses) {
      const code = c.code && cleanCode(c.code)
      if (code && isCode(code) && !seen.has(code)) {
        seen.add(code)
        mine.push({ code, title: c.name || code })
      }
    }
  }
  return { mine, all: codedCourses().filter((c) => !seen.has(c.code)) }
}

/** The course code a deck's subject most likely means ("Dental Anatomy" → DANT221). */
export function guessCode(subject: string | undefined, semesters: Semester[]): string | undefined {
  if (!subject) return undefined
  const { mine, all } = courseOptions(semesters)
  return [...mine, ...all].find((c) => norm(c.title) === norm(subject))?.code
}

export function courseTitle(code: string, semesters: Semester[]) {
  const { mine, all } = courseOptions(semesters)
  return [...mine, ...all].find((c) => c.code === code)?.title ?? code
}
