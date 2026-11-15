import { gradeScale, MAX_GPA } from '../../../data/gradeScale'
import {
  bandForCourse,
  bandForLetter,
  bestPossible,
  cgpa,
  countedCourses,
  coursePercent,
  formatGpa,
  formatMark,
  formatPercent,
  gradedCredits,
  marksNeeded,
  markTotals,
  hasFinal,
  isWeighted,
  NEED_TARGETS,
  remainingWeight,
  weightedTotals,
  sgpa,
  type Course,
  type Semester,
} from '../../../lib/gpa'
import { uid } from '../../../lib/id'
import { is, loneNumber, matchName, parseName, parseScore, parseTarget, parseWeight, SERIES, sentence, skipsWeight, toNum } from './parse'

/**
 * A small rule-based grades assistant. It never guesses numbers:
 * every grade it reports comes from the same functions the Grades page uses.
 */

type Awaiting = 'name' | 'course' | 'courseName' | 'confirmNew' | 'credits' | 'score' | 'max' | 'weight' | 'needCourse' | 'needMax'

export interface Draft {
  name?: string
  courseId?: string
  newCourse?: string
  credits?: number
  score?: number
  max?: number
  /** % of the course grade this mark is worth */
  weight?: number
  /** asked already (and maybe skipped) */
  weightAsked?: boolean
}

export interface ChatState {
  awaiting: Awaiting | null
  draft: Draft
  need?: { courseId?: string; target?: string }
  last?: { semesterId: string; courseId: string; assessmentId: string; createdCourse: boolean; createdSemester: boolean; label: string }
}

export interface Reply {
  text: string
  chips?: string[]
  card?: { label: string; value: string; sub: string }
}

export interface Result {
  state: ChatState
  semesters?: Semester[]
  replies: Reply[]
}

export const initialState: ChatState = { awaiting: null, draft: {} }

export const greeting = (name?: string): Reply => ({
  text: name ? `Hi ${name}. What exam did you do?` : 'Hi. What exam did you do?',
  chips: ['Quiz', 'Midterm', 'Final', 'Practical', 'My GPA', 'What do I need on the final?'],
})

const NAME_CHIPS = ['Quiz', 'Midterm', 'Final', 'Practical', 'Lab']
const MAX_CHIPS = ['10', '20', '25', '30', '50', '100']
const AFTER_SAVE = ['Add another mark', 'Undo', 'What do I need on the final?', 'My GPA']

const current = (semesters: Semester[]) => semesters[semesters.length - 1] as Semester | undefined
const named = (s?: Semester) => (s?.courses ?? []).filter((c) => c.name.trim())

/** Finds a course by name or by its code ("physio", "ORBL223", "orbl"). */
function findCourse(text: string, courses: Course[]) {
  const label = (c: Course) => (c.code ? `${c.name} ${c.code}` : c.name)
  const hit = matchName(text, courses.map(label))
  return courses.find((c) => label(c) === hit)
}

const MARK_STATES: Awaiting[] = ['name', 'course', 'courseName', 'confirmNew', 'credits', 'score', 'max', 'weight']

function courseLine(c: Course) {
  const band = bandForCourse(c)
  const pct = coursePercent(c)
  if (!band) return `${c.name}: no marks yet`
  return `${c.name}: ${pct !== undefined ? `${formatPercent(pct)}% · ` : ''}${band.letter}`
}

export function respond(state: ChatState, input: string, semesters: Semester[], subjects: string[]): Result {
  const text = input.trim()
  if (!text) return { state, replies: [] }

  if (is.cancel(text)) {
    return { state: { ...initialState, last: state.last }, replies: [{ text: 'Okay, cleared. What exam did you do?', chips: NAME_CHIPS }] }
  }
  if (is.help(text)) return { state, replies: [help()] }
  if (is.undo(text)) return undo(state, semesters)

  // answers to a "what do I need" question
  if (state.awaiting === 'needCourse' || state.awaiting === 'needMax') {
    const r = answerNeed(state, text, semesters)
    if (r) return r
  }

  if (is.need(text)) {
    const sem = current(semesters)
    const course = findCourse(text, named(sem))
    return needFlow({ ...state, awaiting: null, need: { courseId: course?.id, target: parseTarget(text) } }, semesters)
  }

  if (state.awaiting === 'weight') {
    const draft: Draft = { ...state.draft, weightAsked: true }
    if (!skipsWeight(text)) {
      const n = parseWeight(`worth ${text.replace(/worth/i, '')}%`).weight ?? loneNumber(text.replace('%', ' '))
      if (n === undefined || n <= 0 || n > 100) return ask(state, 'What percentage of the grade is it? Just the number, like 30. Or say skip.', ['20%', '30%', '50%', 'Skip'])
      draft.weight = n
    }
    return continueMark({ ...state, draft }, semesters, subjects)
  }

  const weighted_ = parseWeight(text)
  const scored = parseScore(weighted_.rest)
  const midFlow = state.awaiting !== null && MARK_STATES.includes(state.awaiting)

  if (is.gpa(text) && scored.score === undefined && !midFlow) return { state, replies: [summary(semesters)] }
  if (is.list(text) && !midFlow) return { state, replies: [listCourses(semesters)] }
  if (is.another(text)) return continueMark({ ...state, awaiting: null, draft: {} }, semesters, subjects)

  const named_ = parseName(scored.rest)
  const sem = current(semesters)
  const course = findCourse(named_.rest, named(sem))
  const hasMarkInfo = scored.score !== undefined || named_.name !== undefined

  if (midFlow || hasMarkInfo) {
    const draft: Draft = { ...state.draft }
    if (named_.name) draft.name = named_.name
    if (scored.score !== undefined) draft.score = scored.score
    if (scored.max !== undefined) draft.max = scored.max
    if (weighted_.weight !== undefined && weighted_.weight > 0 && weighted_.weight <= 100) {
      draft.weight = weighted_.weight
      draft.weightAsked = true
    }
    if (course) {
      draft.courseId = course.id
      draft.newCourse = undefined
    }

    // direct answers to the question just asked
    const lone = loneNumber(named_.rest)
    let next: ChatState = { ...state, draft }
    switch (state.awaiting) {
      case 'name':
        if (!named_.name && scored.score === undefined && !course) draft.name = sentence(text)
        break
      case 'score':
        if (scored.score === undefined) {
          if (lone === undefined) return ask(next, 'Just the number you got, like 18 or 18/20.')
          draft.score = lone
        }
        break
      case 'max':
        if (scored.max === undefined) {
          const n = scored.score === undefined ? (lone ?? loneNumber(text)) : undefined
          if (n === undefined || n <= 0) return ask(next, 'What was it out of? Just the number, like 20.', MAX_CHIPS)
          draft.max = n
        }
        break
      case 'course':
      case 'courseName':
        if (!course && !hasMarkInfo) {
          if (is.otherCourse(text)) return { state: { ...next, awaiting: 'courseName' }, replies: [{ text: 'Type the course name.' }] }
          const suggestion = matchName(text, subjects) ?? sentence(text)
          draft.newCourse = suggestion
          next = { ...next, awaiting: 'confirmNew' }
          return {
            state: next,
            replies: [{ text: `${suggestion} isn’t in ${sem?.name ?? 'your grades'} yet. Add it as a course?`, chips: ['Yes, add it', 'No'] }],
          }
        }
        break
      case 'confirmNew':
        if (is.yes(text)) {
          return ask({ ...next, awaiting: 'credits' }, `How many credits is ${draft.newCourse}?`, ['1', '2', '3', '4', '5'])
        }
        if (is.no(text)) {
          draft.newCourse = undefined
          return askCourse({ ...next, draft }, semesters, subjects)
        }
        break
      case 'credits': {
        const n = loneNumber(text) ?? (Number.isFinite(toNum(text)) ? toNum(text) : undefined)
        if (n === undefined || n <= 0 || n > 20) return ask(next, 'How many credits? Just the number, like 3.', ['1', '2', '3', '4', '5'])
        draft.credits = n
        break
      }
    }

    // a course name they typed that isn't in the semester yet, mentioned alongside a mark
    if (!draft.courseId && !draft.newCourse && hasMarkInfo) {
      const subject = matchName(named_.rest, subjects)
      if (subject) {
        draft.newCourse = subject
        return {
          state: { ...next, draft, awaiting: 'confirmNew' },
          replies: [{ text: `${subject} isn’t in ${sem?.name ?? 'your grades'} yet. Add it as a course?`, chips: ['Yes, add it', 'No'] }],
        }
      }
    }

    return continueMark({ ...next, draft }, semesters, subjects)
  }

  if (course) return { state, replies: [courseDetail(course)] }

  return {
    state,
    replies: [
      {
        text: 'I can save marks and answer grade questions. Try “18/20 physiology quiz”, “my GPA”, or “what do I need on the final?”',
        chips: ['Add a mark', 'My GPA', 'What do I need on the final?'],
      },
    ],
  }
}

function ask(state: ChatState, text: string, chips?: string[]): Result {
  return { state, replies: [{ text, chips }] }
}

function askCourse(state: ChatState, semesters: Semester[], subjects: string[]): Result {
  const courses = named(current(semesters)).map((c) => c.name)
  const chips = courses.length ? [...courses.slice(0, 6), 'Another course'] : subjects.slice(0, 6)
  const what = state.draft.name ? `the ${state.draft.name.toLowerCase()}` : 'it'
  return { state: { ...state, awaiting: 'course' }, replies: [{ text: `Which course was ${what} for?`, chips }] }
}

/** Asks for whatever is still missing, in the order you'd say it, then saves. */
function continueMark(state: ChatState, semesters: Semester[], subjects: string[]): Result {
  const d = state.draft
  if (!d.name) return { state: { ...state, awaiting: 'name' }, replies: [{ text: 'What exam did you do?', chips: NAME_CHIPS }] }
  if (!d.courseId && !d.newCourse) return askCourse(state, semesters, subjects)
  if (d.newCourse && d.credits === undefined) {
    return ask({ ...state, awaiting: 'credits' }, `How many credits is ${d.newCourse}?`, ['1', '2', '3', '4', '5'])
  }
  if (d.score === undefined) return ask({ ...state, awaiting: 'score' }, `Nice. What did you get on the ${d.name.toLowerCase()}?`)
  if (d.max === undefined) {
    const course = current(semesters)?.courses.find((c) => c.id === d.courseId)
    const kind = d.name.split(' ')[0]
    const previous = course?.assessments?.filter((a) => a.name.startsWith(kind)).at(-1)
    const chips = previous ? [String(previous.max), ...MAX_CHIPS.filter((m) => m !== String(previous.max))] : MAX_CHIPS
    return ask({ ...state, awaiting: 'max' }, `${formatMark(d.score)} out of how much?`, chips)
  }
  if (d.weight === undefined && !d.weightAsked) {
    const course = current(semesters)?.courses.find((c) => c.id === d.courseId)
    const courseName = course?.name ?? d.newCourse ?? 'the course'
    const kind = d.name.split(' ')[0]
    const previous = course?.assessments?.filter((a) => a.name.startsWith(kind) && a.weight).at(-1)?.weight
    const left = course && isWeighted(course) ? remainingWeight(course) : 100
    const chips = [...new Set([previous, left > 0 && left < 100 ? left : undefined, 10, 20, 25, 30, 40, 50].filter((n): n is number => !!n))]
      .slice(0, 6)
      .map((n) => `${formatMark(n)}%`)
    return ask(
      { ...state, awaiting: 'weight' },
      `What percentage of ${courseName}’s grade is the ${d.name.toLowerCase()}?${left < 100 ? ` ${formatMark(left)}% of the grade isn’t assigned yet.` : ''}`,
      [...chips, 'Skip'],
    )
  }
  return save(state, semesters)
}

function save(state: ChatState, semesters: Semester[]): Result {
  const d = state.draft
  let sems = semesters
  let createdSemester = false
  if (!sems.length) {
    sems = [{ id: uid(), name: 'Semester 1', courses: [] }]
    createdSemester = true
  }
  const sem = sems[sems.length - 1]
  let course = sem.courses.find((c) => c.id === d.courseId)
  const createdCourse = !course
  if (!course) course = { id: uid(), name: d.newCourse ?? 'New course', credits: d.credits ?? 3, mode: 'marks', assessments: [] }

  // a plain "Quiz" gets the next number: Quiz 1, then Quiz 2…
  let name = d.name!
  const existing = course.assessments ?? []
  if (SERIES.has(name)) name = `${name} ${existing.filter((a) => a.name.startsWith(name)).length + 1}`

  const assessment = { id: uid(), name, score: d.score!, max: d.max!, ...(d.weight ? { weight: d.weight } : {}) }
  const updated: Course = { ...course, mode: 'marks', assessments: [...existing, assessment] }
  const nextSem: Semester = {
    ...sem,
    courses: createdCourse ? [...sem.courses, updated] : sem.courses.map((c) => (c.id === updated.id ? updated : c)),
  }
  const nextSems = [...sems.slice(0, -1), nextSem]

  const totals = markTotals(updated)
  const weighted = isWeighted(updated)
  const counted = weightedTotals(updated).weight
  const band = bandForCourse(updated)!
  const semGpa = sgpa(nextSem)
  const replies: Reply[] = [
    {
      text: `Saved ${name}: ${formatMark(d.score!)}/${formatMark(d.max!)}${d.weight ? `, worth ${formatMark(d.weight)}%` : ''} in ${updated.name}.${createdSemester ? ` I started ${nextSem.name} for you.` : ''}`,
      card: {
        label: weighted ? `${updated.name} · ${formatMark(counted)}% of the grade counted` : `${updated.name} · ${formatMark(totals.score)}/${formatMark(totals.max)}`,
        value: `${formatPercent(coursePercent(updated)!)}%`,
        sub: `${band.letter}   ·   ${nextSem.name} SGPA ${formatGpa(semGpa)}`,
      },
      chips: AFTER_SAVE,
    },
  ]
  if (d.score! > d.max!) replies.unshift({ text: `Heads up: ${formatMark(d.score!)} is more than ${formatMark(d.max!)}. Undo if that was a typo.` })
  if (weighted && counted > 100) replies.push({ text: `These marks add up to ${formatMark(counted)}% of the grade, more than 100%. Check the percentages on the Grades page.` })
  if (weighted && !d.weight) replies.push({ text: `${name} has no percentage, so it isn’t counted in the grade yet. You can add one on the Grades page.` })
  if (band.mustRepeat) replies.push({ text: `${updated.name} is below 60% right now. There’s still time if more marks are coming.` })

  return {
    semesters: nextSems,
    state: {
      awaiting: null,
      draft: {},
      last: { semesterId: nextSem.id, courseId: updated.id, assessmentId: assessment.id, createdCourse, createdSemester, label: `${name} from ${updated.name}` },
    },
    replies,
  }
}

function undo(state: ChatState, semesters: Semester[]): Result {
  const last = state.last
  if (!last) return { state, replies: [{ text: 'Nothing to undo yet.' }] }
  let next = semesters
    .map((s) => {
      if (s.id !== last.semesterId) return s
      const courses = s.courses
        .map((c) => (c.id === last.courseId ? { ...c, assessments: (c.assessments ?? []).filter((a) => a.id !== last.assessmentId) } : c))
        .filter((c) => !(last.createdCourse && c.id === last.courseId))
      return { ...s, courses }
    })
  if (last.createdSemester) next = next.filter((s) => !(s.id === last.semesterId && s.courses.length === 0))
  return { semesters: next, state: { ...initialState }, replies: [{ text: `Removed ${last.label}.`, chips: ['Add a mark', 'My GPA'] }] }
}

function needFlow(state: ChatState, semesters: Semester[]): Result {
  const sem = current(semesters)
  const courses = named(sem)
  if (!courses.length) return { state: { ...initialState, last: state.last }, replies: [{ text: 'Add some marks first, then I can work out what you need.', chips: ['Add a mark'] }] }

  let courseId = state.need?.courseId
  if (!courseId && courses.length === 1) courseId = courses[0].id
  if (!courseId) {
    return {
      state: { ...state, awaiting: 'needCourse' },
      replies: [{ text: 'For which course?', chips: courses.slice(0, 8).map((c) => c.name) }],
    }
  }
  const course = courses.find((c) => c.id === courseId)!
  if (course.mode !== 'marks') {
    return { state: { ...initialState, last: state.last }, replies: [{ text: `${course.name} has its final grade entered directly, so there’s nothing left to work out.` }] }
  }
  if (hasFinal(course)) {
    return { state: { ...initialState, last: state.last }, replies: [{ text: `The final is already in for ${course.name}.`, card: cardFor(course) }] }
  }
  const totals = markTotals(course)
  const remaining = isWeighted(course) ? 0 : 100 - totals.max
  return {
    state: { ...state, awaiting: 'needMax', need: { ...state.need, courseId } },
    replies: [
      {
        text: `What’s the ${course.name} final out of?${remaining > 0 ? ` If the course is out of 100, it’s ${formatMark(remaining)}.` : ''}`,
        chips: [...new Set([...(remaining > 0 ? [formatMark(remaining)] : []), '40', '50', '60'])],
      },
    ],
  }
}

function answerNeed(state: ChatState, text: string, semesters: Semester[]): Result | undefined {
  const courses = named(current(semesters))
  if (state.awaiting === 'needCourse') {
    const course = findCourse(text, courses)
    if (!course) return undefined
    return needFlow({ ...state, awaiting: null, need: { ...state.need, courseId: course.id } }, semesters)
  }
  const finalMax = loneNumber(text) ?? parseScore(text).max
  if (finalMax === undefined || finalMax <= 0) return undefined
  const course = courses.find((c) => c.id === state.need?.courseId)
  if (!course) return undefined
  return { state: { ...initialState, last: state.last }, replies: [needAnswer(course, finalMax, state.need?.target)] }
}

/** Exact marks needed on the final for each grade, assuming nothing else is left. */
export function needAnswer(course: Course, finalMax: number, target?: string): Reply {
  const weighted = isWeighted(course)
  const left = remainingWeight(course)
  if (weighted && left <= 0) {
    return {
      text: `All of ${course.name}’s grade is already assigned to marks, so there’s no final left to count. Right now it’s ${formatPercent(coursePercent(course) ?? 0)}%.`,
      chips: ['Add a mark', 'My GPA'],
    }
  }
  const letters = target ? [target] : NEED_TARGETS
  const lines = letters
    .map((l) => bandForLetter(l))
    .filter((b) => b !== undefined)
    .map((b) => {
      const need = marksNeeded(course, finalMax, b)
      const label = b.letter === 'D' ? 'Pass (D)' : b.letter
      if (need === 'safe') return `${label}: already safe, even with 0`
      if (need === 'unreachable') return `${label}: out of reach`
      return `${label}: ${formatMark(need)} / ${formatMark(finalMax)}`
    })
  const best = bestPossible(course, finalMax)
  const bestBand = gradeScale.find((b) => best >= b.min)!
  const sofar = weighted
    ? `${course.name} so far: ${formatPercent(coursePercent(course) ?? 0)}% with ${formatMark(weightedTotals(course).weight)}% of the grade counted. On a final out of ${formatMark(finalMax)} worth the remaining ${formatMark(left)}%, you need:`
    : `${course.name} so far: ${formatMark(markTotals(course).score)}/${formatMark(markTotals(course).max)}. On a final out of ${formatMark(finalMax)}, you need:`
  return {
    text: `${sofar}\n${lines.join('\n')}\n\nFull marks would give ${formatPercent(best)}% (${bestBand.letter}).`,
    chips: ['Add a mark', 'My GPA'],
  }
}

function cardFor(course: Course): Reply['card'] {
  const band = bandForCourse(course)
  const pct = coursePercent(course)
  const t = markTotals(course)
  return {
    label: course.mode === 'marks' ? `${course.name} · ${formatMark(t.score)}/${formatMark(t.max)}` : course.name,
    value: pct !== undefined ? `${formatPercent(pct)}%` : (band?.letter ?? '—'),
    sub: band ? band.letter : 'no marks yet',
  }
}

function courseDetail(course: Course): Reply {
  const marks = course.assessments ?? []
  const lines = course.mode === 'marks' ? marks.map((a) => `${a.name}: ${formatMark(a.score)}/${formatMark(a.max)}${a.weight ? ` (${formatMark(a.weight)}%)` : ''}`) : []
  return {
    text: lines.length ? `${course.name}\n${lines.join('\n')}` : `${course.name} has no marks yet.`,
    card: lines.length || course.mode !== 'marks' ? cardFor(course) : undefined,
    chips: ['Add a mark', 'What do I need on the final?'],
  }
}

function summary(semesters: Semester[]): Reply {
  const total = cgpa(semesters)
  if (total === null) return { text: 'No grades yet. Tell me a mark to start, like “18/20 physiology quiz”.', chips: NAME_CHIPS }
  const sem = current(semesters)!
  const graded = named(sem).filter((c) => bandForCourse(c))
  const lowest = [...graded].sort((a, b) => bandForCourse(a)!.points - bandForCourse(b)!.points)[0]
  const lines = graded.map(courseLine)
  return {
    text: `${sem.name}\n${lines.join('\n')}${lowest && graded.length > 1 ? `\n\nLowest right now: ${lowest.name}.` : ''}`,
    card: {
      label: `CGPA · ${gradedCredits(countedCourses(semesters))} credits`,
      value: formatGpa(total),
      sub: `out of ${MAX_GPA.toFixed(2)}   ·   ${sem.name} SGPA ${formatGpa(sgpa(sem))}`,
    },
    chips: ['Add a mark', 'What do I need on the final?'],
  }
}

function listCourses(semesters: Semester[]): Reply {
  const courses = named(current(semesters))
  if (!courses.length) return { text: 'No courses yet. Tell me a mark and I’ll add the course.', chips: NAME_CHIPS }
  return { text: courses.map(courseLine).join('\n'), chips: ['Add a mark', 'My GPA'] }
}

function help(): Reply {
  return {
    text:
      'Tell me marks however you like:\n“18/20 physio quiz”\n“got 25 over 30 in the anatomy midterm”\n“85% on the biochem final”\n\nOr ask:\n“my GPA”\n“what do I need on the final to get an A?”\n“undo”',
    chips: ['Add a mark', 'My GPA'],
  }
}
