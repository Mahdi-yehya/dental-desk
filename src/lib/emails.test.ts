import { describe, expect, it } from 'vitest'
import { emailsFor, renderEmail, type StudentNow } from '../../supabase/functions/send-reminders/emails'
import gpaSource from './gpa.ts?raw'
import scaleSource from '../data/gradeScale.ts?raw'
import gpaCopy from '../../supabase/functions/send-reminders/gpa.ts?raw'
import scaleCopy from '../../supabase/functions/send-reminders/gradeScale.ts?raw'

const course = (marks: number) => ({
  id: 'c1',
  name: 'Oral Biology I',
  code: 'ORBL223',
  credits: 3,
  mode: 'marks' as const,
  assessments: Array.from({ length: marks }, (_, i) => ({ id: `m${i}`, name: `Quiz ${i + 1}`, score: 17, max: 20 })),
})
const base: StudentNow = { name: 'Nour Saheli', today: '2026-11-17', hour: 8, joined: '2026-11-16', lastActive: '2026-11-16' }
const exam = (date: string) => ({ id: 'e1', title: 'Oral Biology midterm', subject: 'Oral Biology I', date })
const kinds = (s: StudentNow) => emailsFor(s).map((e) => e.kind)

describe('reminder emails', () => {
  it('sends exam reminders 3 days and 1 day before, at the reminder hour', () => {
    expect(emailsFor({ ...base, exams: [exam('2026-11-20')] }).map((e) => e.subject)).toEqual(['Oral Biology midterm is in 3 days'])
    expect(emailsFor({ ...base, exams: [exam('2026-11-18')] }).map((e) => e.subject)).toEqual(['Oral Biology midterm is tomorrow'])
    expect(kinds({ ...base, exams: [exam('2026-11-19')] })).toEqual([])
    expect(kinds({ ...base, hour: 9, exams: [exam('2026-11-20')] })).toEqual([])
    expect(kinds({ ...base, hour: 9, reminders: { hour: 9 }, exams: [exam('2026-11-20')] })).toEqual(['exam'])
  })

  it('asks for the mark the day after the exam', () => {
    const [e] = emailsFor({ ...base, exams: [exam('2026-11-16')] })
    expect(e.kind).toBe('mark')
    expect(e.cta.path).toBe('/grades')
  })

  it('nudges once, a week after the last visit', () => {
    const quiet = { ...base, joined: '2026-11-01', lastActive: '2026-11-10' }
    expect(emailsFor(quiet).map((e) => e.key)).toEqual(['email:nudge'])
    expect(kinds({ ...quiet, lastActive: '2026-11-11' })).toEqual([])
    // signed up a week ago and never came back
    expect(kinds({ ...base, joined: '2026-11-10', lastActive: undefined })).toEqual(['nudge'])
    // brand new students aren't nudged
    expect(kinds({ ...base, joined: '2026-11-15', lastActive: '2026-11-10' })).toEqual([])
  })

  it('sends a Sunday evening summary with the SGPA', () => {
    const sunday = { ...base, today: '2026-11-22', hour: 19, semesters: [{ id: 's1', name: 'Year 2 · Semester 1', courses: [course(1)] }], exams: [exam('2026-11-25')] }
    const [e] = emailsFor(sunday)
    expect(e.kind).toBe('week')
    expect(e.subject).toBe('Your week: 1 exam')
    expect(e.lines.join(' ')).toContain('Wednesday')
    expect(e.lines.join(' ')).toMatch(/SGPA \d\.\d\d/)
    expect(kinds({ ...sunday, hour: 8 })).not.toContain('week')
    expect(kinds({ ...sunday, today: '2026-11-23' })).not.toContain('week')
    // no courses at all: no summary
    expect(kinds({ ...sunday, semesters: [] })).not.toContain('week')
    expect(emailsFor({ ...sunday, exams: [], semesters: [{ id: 's1', name: 'S1', courses: [course(0)] }] })[0].lines.join(' ')).toContain('No marks yet')
  })

  it('sends nothing once emails are turned off', () => {
    expect(kinds({ ...base, reminders: { email: false }, exams: [exam('2026-11-20')] })).toEqual([])
    expect(kinds({ ...base, reminders: { exams: false }, exams: [exam('2026-11-20')] })).toEqual([])
  })

  it('escapes what students typed', () => {
    const [e] = emailsFor({ ...base, exams: [{ ...exam('2026-11-20'), title: '<b>Final</b>' }] })
    const { html, text } = renderEmail(e, 'https://thedentaldesk.app/unsubscribe?u=1&t=2')
    expect(html).not.toContain('<b>Final</b>')
    expect(html).toContain('&lt;b&gt;Final')
    expect(text).toContain('Stop these emails')
  })

  it('uses an up-to-date copy of the app’s GPA code (else run npm run functions:sync)', () => {
    expect(gpaCopy.endsWith(gpaSource.replace("from '../data/gradeScale'", "from './gradeScale.ts'"))).toBe(true)
    expect(scaleCopy.endsWith(scaleSource)).toBe(true)
  })
})
