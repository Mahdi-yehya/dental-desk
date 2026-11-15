import { describe, expect, it } from 'vitest'
import { initialState, respond, type ChatState } from './engine'
import { parseName, parseScore, parseTarget, matchName } from './parse'
import { cgpa, coursePercent, type Semester } from '../../../lib/gpa'

const subjects = ['Dental Anatomy', 'Oral Histology', 'Physiology', 'Biochemistry']

/** Plays a conversation and returns the final data plus every reply. */
function chat(messages: string[], semesters: Semester[] = []) {
  let state: ChatState = initialState
  let sems = semesters
  const replies: string[] = []
  for (const m of messages) {
    const r = respond(state, m, sems, subjects)
    state = r.state
    if (r.semesters) sems = r.semesters
    replies.push(r.replies.map((x) => [x.text, x.card ? `${x.card.value} ${x.card.sub}` : ''].join(' ')).join(' | '))
  }
  return { state, sems, replies, last: replies[replies.length - 1] }
}

const withPhysio = (): Semester[] => [
  {
    id: 's1',
    name: 'Semester 1',
    courses: [
      { id: 'p', name: 'Physiology', credits: 3, mode: 'marks', assessments: [{ id: 'a', name: 'Quiz 1', score: 18, max: 20 }] },
      { id: 'h', name: 'Oral Histology', credits: 2, mode: 'marks', assessments: [] },
    ],
  },
]

describe('parsing', () => {
  it('reads scores in different phrasings', () => {
    expect(parseScore('18/20 physio quiz')).toMatchObject({ score: 18, max: 20 })
    expect(parseScore('got 25 over 30 in anatomy')).toMatchObject({ score: 25, max: 30 })
    expect(parseScore('7 out of 10')).toMatchObject({ score: 7, max: 10 })
    expect(parseScore('17,5/20')).toMatchObject({ score: 17.5, max: 20 })
    expect(parseScore('85% on the final')).toMatchObject({ score: 85, max: 100 })
    expect(parseScore('quiz 2 18/20')).toMatchObject({ score: 18, max: 20 })
  })

  it('names assessments', () => {
    expect(parseName('physio quiz 2').name).toBe('Quiz 2')
    expect(parseName('the midterm exam').name).toBe('Midterm')
    expect(parseName('final exam').name).toBe('Final')
    expect(parseName('mid').name).toBe('Midterm')
  })

  it('matches courses from short forms', () => {
    const names = ['Physiology', 'Oral Histology', 'Biochemistry', 'Dental Anatomy']
    expect(matchName('18/20 physio quiz', names)).toBe('Physiology')
    expect(matchName('histo midterm', names)).toBe('Oral Histology')
    expect(matchName('biochem', names)).toBe('Biochemistry')
    expect(matchName('anatomy final', names)).toBe('Dental Anatomy')
    expect(matchName('quiz 18/20', names)).toBeUndefined()
  })

  it('reads target grades without mistaking the word "a"', () => {
    expect(parseTarget('what do I need to get an A')).toBe('A')
    expect(parseTarget('to get a B+ in physio')).toBe('B+')
    expect(parseTarget('to get a good grade')).toBeUndefined()
    expect(parseTarget('what do I need to pass')).toBe('D')
  })
})

describe('adding marks', () => {
  it('saves a full sentence in one go', () => {
    const { sems, last } = chat(['25/30 physio midterm', 'skip'], withPhysio())
    const p = sems[0].courses[0]
    expect(p.assessments).toHaveLength(2)
    expect(p.assessments![1]).toMatchObject({ name: 'Midterm', score: 25, max: 30 })
    expect(coursePercent(p)).toBeCloseTo(86, 0)
    expect(last).toContain('Saved Midterm: 25/30 in Physiology')
    expect(last).toContain('A-')
  })

  it('asks step by step: what exam, which course, what she got, out of how much, what % of the grade', () => {
    const r = chat(['Midterm', 'Physiology', '25', '30', '30%'], withPhysio())
    expect(r.replies[0]).toContain('Which course was the midterm for?')
    expect(r.replies[1]).toContain('What did you get on the midterm?')
    expect(r.replies[2]).toContain('25 out of how much?')
    expect(r.replies[3]).toContain('What percentage of Physiology’s grade is the midterm?')
    expect(r.replies[4]).toContain('Saved Midterm: 25/30, worth 30% in Physiology')
    expect(r.sems[0].courses[0].assessments!.at(-1)).toMatchObject({ name: 'Midterm', score: 25, max: 30, weight: 30 })
  })

  it('numbers repeated quizzes and suggests the usual total', () => {
    const r = chat(['quiz', 'physio', '16'], withPhysio())
    expect(r.replies[2]).toContain('out of how much')
    const done = chat(['quiz', 'physio', '16', '20', 'skip'], withPhysio())
    expect(done.sems[0].courses[0].assessments!.map((a) => a.name)).toEqual(['Quiz 1', 'Quiz 2'])
  })

  it('creates a course she mentions that does not exist yet', () => {
    const r = chat(['18/20 biochem quiz', 'yes', '3', '10'])
    expect(r.replies[0]).toContain('Biochemistry isn’t in')
    expect(r.replies[1]).toContain('How many credits is Biochemistry?')
    expect(r.sems).toHaveLength(1)
    expect(r.sems[0].courses[0]).toMatchObject({ name: 'Biochemistry', credits: 3 })
    expect(r.last).toContain('I started Semester 1 for you')
  })

  it('undo removes the last mark, and a course it created', () => {
    const r = chat(['18/20 biochem quiz', 'yes', '3', '10', 'undo'])
    expect(r.sems).toHaveLength(0)
    const p = chat(['25/30 physio midterm', 'skip', 'undo'], withPhysio())
    expect(p.sems[0].courses[0].assessments).toHaveLength(1)
  })

  it('cancel drops a half-finished mark', () => {
    const r = chat(['midterm', 'cancel', '18/20 physio quiz', 'skip'], withPhysio())
    expect(r.sems[0].courses[0].assessments!.at(-1)).toMatchObject({ name: 'Quiz 2', score: 18, max: 20 })
  })
})

describe('questions', () => {
  it('gives CGPA and SGPA from the real numbers', () => {
    const sems = withPhysio()
    const r = chat(['my gpa'], sems)
    expect(r.last).toContain((cgpa(sems) ?? 0).toFixed(2))
    expect(r.last).toContain('Physiology: 90%')
  })

  it('works out what she needs on the final', () => {
    // Physiology so far 18/20; final out of 80 → total 100. A needs 90 → 72/80
    const r = chat(['what do I need on the physio final', '80'], withPhysio())
    expect(r.replies[0]).toContain('final out of')
    expect(r.last).toContain('A: 72 / 80')
    expect(r.last).toContain('Pass (D): 42 / 80')
    expect(r.last).toContain('Full marks would give 98%')
  })

  it('answers for one target grade, and says when it is out of reach', () => {
    const sems: Semester[] = [
      { id: 's', name: 'S1', courses: [{ id: 'c', name: 'Physiology', credits: 3, mode: 'marks', assessments: [{ id: 'a', name: 'Midterm', score: 10, max: 50 }] }] },
    ]
    const r = chat(['what do I need to get an A', '50'], sems)
    expect(r.last).toContain('A: out of reach')
  })
})

describe('course codes', () => {
  const coded = (): Semester[] => [
    {
      id: 's',
      name: 'Year 2 · Semester 1',
      courses: [
        { id: 'o', code: 'ORBL223', name: 'Oral Biology I', credits: 3, mode: 'marks', assessments: [] },
        { id: 'p', code: 'PHRM224', name: 'Pharmacology', credits: 2, mode: 'marks', assessments: [] },
      ],
    },
  ]

  it('understands a course by its code', () => {
    const r = chat(['18/20 ORBL223 quiz', 'skip'], coded())
    expect(r.sems[0].courses[0].assessments).toHaveLength(1)
    expect(r.last).toContain('in Oral Biology I')
  })

  it('still understands short names', () => {
    const r = chat(['25/30 pharma midterm', 'skip'], coded())
    expect(r.sems[0].courses[1].assessments?.[0]).toMatchObject({ name: 'Midterm', score: 25, max: 30 })
  })
})

describe('exam weights', () => {
  const course = (): Semester[] => [
    { id: 's', name: 'S1', courses: [{ id: 'p', name: 'Physiology', credits: 3, mode: 'marks', assessments: [{ id: 'q', name: 'Quiz 1', score: 18, max: 20, weight: 20 }] }] },
  ]

  it('reads the weight from the sentence and does not ask again', () => {
    const r = chat(['25/30 physio midterm worth 30%'], course())
    const marks = r.sems[0].courses[0].assessments!
    expect(marks.at(-1)).toMatchObject({ name: 'Midterm', score: 25, max: 30, weight: 30 })
    // (18 + 25) / 50 = 86% with half the grade counted
    expect(coursePercent(r.sems[0].courses[0])).toBeCloseTo(86)
    expect(r.last).toContain('86%')
  })

  it('suggests what is left of the grade and the usual weight for that kind of mark', () => {
    const r = chat(['quiz', 'physio', '17', '20'], course())
    expect(r.replies[3]).toContain('80% of the grade isn’t assigned yet')
    const saved = chat(['quiz', 'physio', '17', '20', '20%'], course())
    expect(saved.sems[0].courses[0].assessments!.at(-1)).toMatchObject({ name: 'Quiz 2', weight: 20 })
  })

  it('a "30%" answer to the weight question is never read as a score', () => {
    const r = chat(['midterm', 'physio', '25', '30', '30%'], course())
    expect(r.sems[0].courses[0].assessments!.at(-1)).toMatchObject({ score: 25, max: 30, weight: 30 })
  })

  it('warns when a weighted course gets a mark without a percentage', () => {
    const r = chat(['25/30 physio midterm', 'skip'], course())
    expect(r.last).toContain('isn’t counted in the grade yet')
  })

  it('works out the final using the weight that is left', () => {
    const sems = course()
    sems[0].courses[0].assessments!.push({ id: 'm', name: 'Midterm', score: 25, max: 30, weight: 30 })
    const r = chat(['what do I need on the final', '100'], sems)
    expect(r.last).toContain('worth the remaining 50%')
    expect(r.last).toContain('A: 94 / 100')
  })
})
