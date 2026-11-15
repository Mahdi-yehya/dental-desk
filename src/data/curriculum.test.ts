import { describe, expect, it } from 'vitest'
import { facultyElectives, planFor, studyPlan } from './curriculum'

const credits = (n: number) => studyPlan[n - 1].courses.reduce((a, c) => a + c.credits, 0)

describe('study plan', () => {
  it('has 10 semesters over 5 years, two per year', () => {
    expect(studyPlan).toHaveLength(10)
    expect(studyPlan.map((s) => `${s.year}.${s.term}`)).toEqual(['1.1', '1.2', '2.1', '2.2', '3.1', '3.2', '4.1', '4.2', '5.1', '5.2'])
  })

  it('maps year + semester to the right courses', () => {
    const y2s1 = planFor(2, 1)!
    expect(y2s1.number).toBe(3)
    expect(y2s1.courses.find((c) => c.code === 'ORBL223')).toMatchObject({ title: 'Oral Biology I', credits: 3 })
    expect(planFor(5, 2)!.courses.find((c) => c.code === 'ENDO524')?.credits).toBe(4)
  })

  it('matches the credit totals in the published plan', () => {
    // sums of the Credits column, electives included
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(credits)).toEqual([18, 18, 18, 18, 18, 18, 18, 18, 18, 18])
  })

  it('codes are unique and electives are listed', () => {
    const codes = studyPlan.flatMap((s) => s.courses.map((c) => c.code).filter(Boolean))
    expect(new Set(codes).size).toBe(codes.length)
    expect(facultyElectives).toHaveLength(22)
  })
})
