import { describe, expect, it } from 'vitest'
import type { Course } from '../../lib/gpa'
import { kindOf, nextMarkName, previewPercent, removeMark, suggestedMaxes, upsertMark } from './ops'

const course = (): Course => ({
  id: 'c',
  name: 'Pharmacology',
  credits: 2,
  mode: 'marks',
  assessments: [
    { id: 'q1', name: 'Quiz 1', score: 18, max: 20, weight: 20 },
    { id: 'm', name: 'Midterm', score: 25, max: 30, weight: 30 },
  ],
})

describe('mark helpers', () => {
  it('numbers quizzes, leaves one-off exams alone', () => {
    expect(nextMarkName(course(), 'Quiz')).toBe('Quiz 2')
    expect(nextMarkName(course(), 'Final')).toBe('Final')
    // editing Quiz 1 keeps it Quiz 1
    expect(nextMarkName(course(), 'Quiz', 'q1')).toBe('Quiz 1')
  })

  it('adds, edits and removes marks', () => {
    const added = upsertMark(course(), { id: 'q2', name: 'Quiz 2', score: 17, max: 20, weight: 20 })
    expect(added.assessments).toHaveLength(3)
    const edited = upsertMark(added, { id: 'q2', name: 'Quiz 2', score: 19, max: 20, weight: 20 })
    expect(edited.assessments).toHaveLength(3)
    expect(edited.assessments![2].score).toBe(19)
    expect(removeMark(edited, 'm').assessments!.map((a) => a.id)).toEqual(['q1', 'q2'])
  })

  it('previews the course grade before saving', () => {
    // (18 + 25 + 17) / 70
    expect(previewPercent(course(), { id: 'new', name: 'Quiz 2', score: 17, max: 20, weight: 20 })).toBeCloseTo(85.71, 1)
  })

  it('suggests the last total for that kind first', () => {
    expect(suggestedMaxes(course(), 'Quiz')[0]).toBe(20)
    expect(suggestedMaxes(course(), 'Midterm')[0]).toBe(30)
    expect(kindOf('Quiz 2')).toBe('Quiz')
    expect(kindOf('Spotter exam')).toBeUndefined()
  })
})
