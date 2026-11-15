/**
 * Preclinic and clinic requirements: the work a course asks for (e.g. "Class I preparation ×5"),
 * each logged as it's done and signed.
 */
export interface RequirementLog {
  id: string
  /** "yyyy-MM-dd" */
  date: string
  /** e.g. "signed by Dr. Haddad" */
  note?: string
}

export interface Requirement {
  id: string
  name: string
  /** how many are needed */
  target: number
  /** optional deadline, "yyyy-MM-dd" */
  due?: string
  done: RequirementLog[]
}

export const requirementsKey = (courseId: string) => `requirements:${courseId}`

export const doneCount = (r: Requirement) => Math.min(r.done.length, r.target)
export const isComplete = (r: Requirement) => r.done.length >= r.target

/** Totals for a list: extra logs past a target don't count twice. */
export function progress(reqs: Requirement[]) {
  const target = reqs.reduce((s, r) => s + r.target, 0)
  const done = reqs.reduce((s, r) => s + doneCount(r), 0)
  return { done, target, ratio: target ? done / target : 0 }
}

export const logOne = (r: Requirement, log: RequirementLog): Requirement => ({ ...r, done: [...r.done, log] })

export const unlog = (r: Requirement, logId: string): Requirement => ({ ...r, done: r.done.filter((l) => l.id !== logId) })

export const upsertRequirement = (reqs: Requirement[], r: Requirement) =>
  reqs.some((x) => x.id === r.id) ? reqs.map((x) => (x.id === r.id ? r : x)) : [...reqs, r]

export const removeRequirement = (reqs: Requirement[], id: string) => reqs.filter((r) => r.id !== id)

/** Days from `today` to `date`, both "yyyy-MM-dd". */
const daysBetween = (today: string, date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)

export interface DueItem {
  courseId: string
  requirement: Requirement
  /** days until due; negative when overdue */
  days: number
}

/** Unfinished requirements due within `within` days (overdue ones too), soonest first. */
export function dueSoon(byCourse: { courseId: string; reqs: Requirement[] }[], today: string, within = 7): DueItem[] {
  return byCourse
    .flatMap(({ courseId, reqs }) =>
      reqs.filter((r) => r.due && !isComplete(r)).map((r) => ({ courseId, requirement: r, days: daysBetween(today, r.due!) })),
    )
    .filter((x) => x.days <= within)
    .sort((a, b) => a.days - b.days)
}
