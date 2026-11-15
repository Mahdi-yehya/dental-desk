import { gradeScale, type GradeBand } from '../data/gradeScale'

/** One graded piece of a course: a quiz, midterm, final, practical… */
export interface Assessment {
  id: string
  name: string
  score: number
  /** what it's marked out of, e.g. 20 for "18 / 20" */
  max: number
  /** share of the course grade, in %, e.g. 30 for a midterm worth 30% */
  weight?: number
}

export type CourseMode = 'marks' | 'percent' | 'letter'

export interface Course {
  id: string
  /** official code from the study plan, e.g. ORBL223 */
  code?: string
  name: string
  credits: number
  /** marks: add each quiz/exam as score / out of; percent or letter: enter the final result directly */
  mode: CourseMode
  assessments?: Assessment[]
  percent?: number
  letter?: string
}

export interface Semester {
  id: string
  name: string
  /** 1–10 in the study plan */
  number?: number
  courses: Course[]
}

/** A percentage maps to the first band whose minimum it reaches (89.5 → A-). */
export function bandForPercent(pct: number): GradeBand {
  const clamped = Math.max(0, Math.min(100, pct))
  return gradeScale.find((b) => clamped >= b.min) ?? gradeScale[gradeScale.length - 1]
}

export function bandForLetter(letter: string): GradeBand | undefined {
  return gradeScale.find((b) => b.letter === letter)
}

const valid = (n: unknown): n is number => typeof n === 'number' && !Number.isNaN(n)

/** Total marks earned and possible across a course's assessments. */
export function markTotals(c: Course) {
  let score = 0
  let max = 0
  for (const a of c.assessments ?? []) {
    if (!valid(a.score) || !valid(a.max) || a.max <= 0) continue
    score += a.score
    max += a.max
  }
  return { score, max }
}

/** The course percentage: all marks added up over everything they were out of. */
/** A course is weighted once any of its marks has a percentage of the grade. */
export const isWeighted = (c: Course) => (c.assessments ?? []).some((a) => valid(a.weight) && a.weight > 0)

/** Weighted marks: points earned (out of the weight counted so far) and the weight counted. */
export function weightedTotals(c: Course) {
  let earned = 0
  let weight = 0
  for (const a of c.assessments ?? []) {
    if (!valid(a.weight) || a.weight <= 0 || !valid(a.score) || !valid(a.max) || a.max <= 0) continue
    earned += (a.score / a.max) * a.weight
    weight += a.weight
  }
  return { earned, weight }
}

/** How much of the grade isn't assigned to a mark yet (for the final, usually). */
export const remainingWeight = (c: Course) => Math.max(0, 100 - weightedTotals(c).weight)

/**
 * The course percentage so far.
 * Weighted: each mark counts by its share of the grade (marks without a share are left out).
 * Not weighted: all marks added up over everything they were out of.
 */
export function coursePercent(c: Course): number | undefined {
  if (c.mode === 'marks') {
    if (isWeighted(c)) {
      const { earned, weight } = weightedTotals(c)
      return weight > 0 ? (earned / weight) * 100 : undefined
    }
    const { score, max } = markTotals(c)
    return max > 0 ? (score / max) * 100 : undefined
  }
  if (c.mode === 'percent') return valid(c.percent) ? c.percent : undefined
  return undefined
}

export function bandForCourse(c: Course): GradeBand | undefined {
  if (c.mode === 'letter') return c.letter ? bandForLetter(c.letter) : undefined
  const pct = coursePercent(c)
  return pct === undefined ? undefined : bandForPercent(pct)
}

/** Weighted average of grade points by credits. null when nothing is graded yet. */
export function gpa(courses: Course[]): number | null {
  let points = 0
  let credits = 0
  for (const c of courses) {
    const band = bandForCourse(c)
    if (!band || !(c.credits > 0)) continue
    points += band.points * c.credits
    credits += c.credits
  }
  return credits === 0 ? null : points / credits
}

export const sgpa = (s: Semester) => gpa(s.courses)
/**
 * The courses that count toward the CGPA. BAU rule: when a course is retaken, the new
 * grade replaces the old one. Attempts are matched by course code, and the latest graded
 * attempt wins (semesters in study-plan order, then in the order they were added).
 * Until the retake has a grade, the earlier one still counts.
 */
export function countedCourses(semesters: Semester[]): Course[] {
  const ordered = semesters
    .map((s, i) => ({ s, i }))
    .sort((a, b) => (a.s.number ?? Infinity) - (b.s.number ?? Infinity) || a.i - b.i)
    .flatMap(({ s }) => s.courses)
  const latest = new Map<string, Course>()
  for (const c of ordered) {
    const code = c.code?.trim().toUpperCase()
    if (code && bandForCourse(c)) latest.set(code, c)
  }
  return ordered.filter((c) => {
    const code = c.code?.trim().toUpperCase()
    return !code || !latest.has(code) || latest.get(code) === c
  })
}

export const cgpa = (semesters: Semester[]) => gpa(countedCourses(semesters))

export function gradedCredits(courses: Course[]) {
  return courses.reduce((sum, c) => (bandForCourse(c) && c.credits > 0 ? sum + c.credits : sum), 0)
}

export const formatGpa = (v: number | null) => (v === null ? '—' : v.toFixed(2))

/** 83.333 → "83.3", 100 → "100" */
export const formatPercent = (v: number) => (Math.round(v * 10) / 10).toString()

/** Trims float noise so 0.1 + 0.2 shows as 0.3 */
export const formatMark = (v: number) => (Math.round(v * 100) / 100).toString()

/** The next letter up from a percentage, how far away it is, and progress through the current band (0–1). */
export function nextBand(pct: number): { band: GradeBand; gap: number; progress: number } | undefined {
  const current = bandForPercent(pct)
  const idx = gradeScale.indexOf(current)
  if (idx <= 0) return undefined
  const up = gradeScale[idx - 1]
  const progress = Math.max(0, Math.min(1, (pct - current.min) / (up.min - current.min)))
  return { band: up, gap: up.min - pct, progress }
}

export type Needed = number | 'safe' | 'unreachable'

/** Marks needed on a final out of `finalMax` to reach `band`, assuming nothing else is left. */
export function marksNeeded(course: Course, finalMax: number, band: GradeBand, finalWeight?: number): Needed {
  if (isWeighted(course)) {
    const { earned, weight } = weightedTotals(course)
    const wf = finalWeight ?? remainingWeight(course)
    if (wf <= 0) return earned / Math.max(weight, 1) * 100 >= band.min ? 'safe' : 'unreachable'
    // fraction of the final needed so that (earned + x·wf) / (weight + wf) reaches the band
    const x = ((band.min / 100) * (weight + wf) - earned) / wf
    if (x <= 0) return 'safe'
    if (x > 1) return 'unreachable'
    return Math.ceil(x * finalMax * 10) / 10
  }
  const { score, max } = markTotals(course)
  const need = (band.min / 100) * (max + finalMax) - score
  if (need <= 0) return 'safe'
  if (need > finalMax) return 'unreachable'
  return Math.ceil(need * 10) / 10
}

/** The course percentage with full marks on the final. */
export function bestPossible(course: Course, finalMax: number, finalWeight?: number) {
  if (isWeighted(course)) {
    const { earned, weight } = weightedTotals(course)
    const wf = finalWeight ?? remainingWeight(course)
    return weight + wf > 0 ? ((earned + wf) / (weight + wf)) * 100 : 0
  }
  const { score, max } = markTotals(course)
  return ((score + finalMax) / (max + finalMax)) * 100
}

export const NEED_TARGETS = ['A', 'B+', 'B', 'C', 'D']
export const hasFinal = (c: Course) => (c.assessments ?? []).some((a) => /^final\b/i.test(a.name))
