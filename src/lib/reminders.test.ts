import { describe, expect, it } from 'vitest'
import { daysBetween, localNow, prefsFrom, remindersFor } from '../../supabase/functions/send-reminders/reminders'

const exam = (id: string, date: string, title = 'Physiology final') => ({ id, title, subject: 'Physiology', date })

describe('reminders', () => {
  it('counts days between dates', () => {
    expect(daysBetween('2026-11-11', '2026-11-18')).toBe(7)
    expect(daysBetween('2026-11-11', '2026-11-11')).toBe(0)
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
  })

  it('reminds a week, 3 days, a day before and on the day, nothing else', () => {
    const today = '2026-11-11'
    const r = remindersFor({ exams: [exam('a', '2026-11-18'), exam('b', '2026-11-14'), exam('c', '2026-11-12'), exam('d', '2026-11-11'), exam('e', '2026-11-13'), exam('f', '2026-11-10')] }, today)
    expect(r.map((x) => x.title)).toEqual([
      'Physiology final is in a week',
      'Physiology final is in 3 days',
      'Physiology final is tomorrow',
      'Physiology final is today. You’ve got this.',
    ])
    expect(new Set(r.map((x) => x.key)).size).toBe(4)
  })

  it('counts flashcards due today or overdue', () => {
    const cards = [{ srs: { due: '2026-11-10' } }, { srs: { due: '2026-11-11' } }, { srs: { due: '2026-11-12' } }]
    expect(remindersFor({ cards }, '2026-11-11')[0].title).toBe('2 flashcards to review today')
    expect(remindersFor({ cards: [{ srs: { due: '2026-11-12' } }] }, '2026-11-11')).toEqual([])
  })

  it('respects turned-off reminders and deleted data', () => {
    const data = { exams: [exam('a', '2026-11-12')], cards: [{ srs: { due: '2026-11-11' } }] }
    expect(remindersFor({ ...data, reminders: { exams: false } }, '2026-11-11').map((r) => r.url)).toEqual(['/flashcards/all/study'])
    expect(remindersFor({ ...data, reminders: { flashcards: false } }, '2026-11-11').map((r) => r.url)).toEqual(['/exams'])
    expect(remindersFor({ exams: { $deleted: true }, cards: { $deleted: true } }, '2026-11-11')).toEqual([])
    expect(prefsFrom(undefined).hour).toBe(8)
  })

  it('works out the local date and hour in Beirut', () => {
    // 10 Nov 2026 22:30 UTC = 11 Nov 00:30 in Beirut (UTC+2)
    expect(localNow('Asia/Beirut', new Date('2026-11-10T22:30:00Z'))).toEqual({ date: '2026-11-11', hour: 0 })
    expect(localNow('Not/AZone', new Date('2026-11-11T06:00:00Z')).hour).toBe(8)
  })
})
