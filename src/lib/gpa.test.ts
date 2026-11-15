import { describe, expect, it } from 'vitest'
import { bandForCourse, bandForLetter, bandForPercent, bestPossible, cgpa, countedCourses, coursePercent, gpa, isWeighted, marksNeeded, markTotals, nextBand, remainingWeight, weightedTotals, type Course } from './gpa'

const c = (credits: number, percent: number): Course => ({ id: String(Math.random()), name: 'x', credits, mode: 'percent', percent })

describe('grading scale', () => {
  it('maps percentages to the university bands', () => {
    expect(bandForPercent(100).letter).toBe('A+')
    expect(bandForPercent(95).letter).toBe('A+')
    expect(bandForPercent(94).letter).toBe('A')
    expect(bandForPercent(89).letter).toBe('A-')
    expect(bandForPercent(89.5).letter).toBe('A-')
    expect(bandForPercent(83).points).toBe(3.33)
    expect(bandForPercent(76).letter).toBe('B-')
    expect(bandForPercent(70).letter).toBe('C')
    expect(bandForPercent(65).letter).toBe('C-')
    expect(bandForPercent(60).letter).toBe('D')
    expect(bandForPercent(59).letter).toBe('F')
    expect(bandForPercent(59).mustRepeat).toBe(true)
  })
})

describe('gpa', () => {
  it('weights grade points by credits', () => {
    // 3 credits A (4.00) + 1 credit B (3.00) = 15 / 4 = 3.75
    expect(gpa([c(3, 92), c(1, 81)])).toBeCloseTo(3.75)
  })

  it('ignores ungraded or zero-credit courses', () => {
    const ungraded: Course = { id: 'u', name: 'u', credits: 3, mode: 'letter' }
    expect(gpa([c(2, 80), ungraded, c(0, 50)])).toBeCloseTo(3)
    expect(gpa([ungraded])).toBeNull()
  })

  it('cgpa covers all semesters', () => {
    const v = cgpa([
      { id: 'a', name: 'S1', courses: [c(3, 95)] },
      { id: 'b', name: 'S2', courses: [{ id: 'l', name: 'l', credits: 3, mode: 'letter', letter: 'C' }] },
    ])
    expect(v).toBeCloseTo(3)
  })

  it('a retake replaces the old grade in the cgpa', () => {
    const fail: Course = { id: 'f', code: 'PHYL221', name: 'Physiology', credits: 2, mode: 'letter', letter: 'F' }
    const retake: Course = { id: 'r', code: 'phyl221', name: 'Physiology', credits: 2, mode: 'letter', letter: 'A' }
    const other: Course = { id: 'o', code: 'ANAT221', name: 'Anatomy', credits: 2, mode: 'letter', letter: 'B' }
    const s1 = { id: 'a', name: 'S1', number: 1, courses: [fail, other] }
    // retake added as a later semester, even if listed first
    expect(cgpa([{ id: 'b', name: 'S3', number: 3, courses: [retake] }, s1])).toBeCloseTo(3.5)
    expect(countedCourses([s1, { id: 'b', name: 'S3', number: 3, courses: [retake] }]).map((c) => c.id)).toEqual(['o', 'r'])
    // until the retake is graded, the F still counts
    const pending: Course = { ...retake, letter: undefined }
    expect(cgpa([s1, { id: 'b', name: 'S3', number: 3, courses: [pending] }])).toBeCloseTo(1.5)
  })
})

describe('marks', () => {
  const marks = (...pairs: [number, number][]): Course => ({
    id: 'm',
    name: 'Physiology',
    credits: 3,
    mode: 'marks',
    assessments: pairs.map(([score, max], i) => ({ id: String(i), name: `Q${i}`, score, max })),
  })

  it('adds every mark over everything it was out of', () => {
    expect(markTotals(marks([20, 20], [30, 30], [10, 10]))).toEqual({ score: 60, max: 60 })
    expect(coursePercent(marks([20, 20], [30, 30], [10, 10]))).toBe(100)
    expect(coursePercent(marks([18, 20], [25, 30], [7, 10]))).toBeCloseTo(83.333, 2)
    expect(bandForCourse(marks([18, 20], [25, 30], [7, 10]))?.letter).toBe('B+')
  })

  it('a course with no marks yet is ungraded', () => {
    expect(bandForCourse(marks())).toBeUndefined()
    expect(gpa([marks()])).toBeNull()
  })

  it('feeds SGPA with credit weighting', () => {
    // 3 cr at 100% (4.00) + 1 cr at 50/60 → 83.3% B+ (3.33) = (12 + 3.33) / 4
    const b = { ...marks([18, 20], [25, 30], [7, 10]), credits: 1 }
    expect(gpa([marks([20, 20], [30, 30], [10, 10]), b])).toBeCloseTo((12 + 3.33) / 4)
  })

  it('skips marks with no "out of"', () => {
    expect(coursePercent(marks([5, 0], [8, 10]))).toBe(80)
  })
})

describe('at a glance', () => {
  const course = (score: number, max: number): Course => ({
    id: 'c',
    name: 'Physiology',
    credits: 3,
    mode: 'marks',
    assessments: [{ id: 'a', name: 'Midterm', score, max }],
  })

  it('finds the next letter and the gap to it', () => {
    const n = nextBand(84.4)!
    expect(n.band.letter).toBe('A-')
    expect(n.gap).toBeCloseTo(1.6)
    expect(nextBand(97)).toBeUndefined()
    expect(nextBand(50)!.band.letter).toBe('D')
  })

  it('works out marks needed on the final', () => {
    // 18/20 so far, final out of 80 → total 100
    expect(marksNeeded(course(18, 20), 80, bandForLetter('A')!)).toBe(72)
    expect(marksNeeded(course(18, 20), 80, bandForLetter('D')!)).toBe(42)
    expect(marksNeeded(course(10, 50), 50, bandForLetter('A')!)).toBe('unreachable')
    expect(marksNeeded(course(20, 20), 5, bandForLetter('C')!)).toBe('safe')
    expect(bestPossible(course(18, 20), 80)).toBe(98)
  })
})

describe('weighted marks', () => {
  const weighted = (...marks: [number, number, number?][]): Course => ({
    id: 'w',
    name: 'Physiology',
    credits: 3,
    mode: 'marks',
    assessments: marks.map(([score, max, weight], i) => ({ id: String(i), name: `M${i}`, score, max, weight })),
  })

  it('counts each mark by its share of the grade', () => {
    // 25/30 on a 30% midterm + 18/20 on a 20% quiz = (25 + 18) / 50 = 86%
    const c = weighted([25, 30, 30], [18, 20, 20])
    expect(isWeighted(c)).toBe(true)
    expect(weightedTotals(c).weight).toBe(50)
    expect(coursePercent(c)).toBeCloseTo(86)
    expect(remainingWeight(c)).toBe(50)
  })

  it('weights change the result compared to plain totals', () => {
    // 9/10 worth 40% and 30/100 worth 20%: weighted = (36 + 6) / 60 = 70%; plain totals would give 39/110 = 35.5%
    const c = weighted([9, 10, 40], [30, 100, 20])
    expect(coursePercent(c)).toBeCloseTo(70)
  })

  it('works out what is needed on a weighted final', () => {
    // 50% of the grade done at 86%; final out of 100 worth the remaining 50%
    const c = weighted([25, 30, 30], [18, 20, 20])
    // A (90): (43 + x·50) / 100 ≥ 0.9 → x = 0.94 → 94/100
    expect(marksNeeded(c, 100, bandForLetter('A')!)).toBe(94)
    // pass (60): x = 0.34 → 34/100
    expect(marksNeeded(c, 100, bandForLetter('D')!)).toBe(34)
    expect(bestPossible(c, 100)).toBeCloseTo(93)
  })

  it('courses without weights still use plain totals', () => {
    const c = weighted([18, 20], [7, 10])
    expect(isWeighted(c)).toBe(false)
    expect(coursePercent(c)).toBeCloseTo(83.333, 2)
  })
})
