import { describe, expect, it } from 'vitest'
import { daysBetween, localNow, prefsFrom, remindersFor, replyAlert } from '../../supabase/functions/send-reminders/reminders'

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

  it('respects turned-off reminders and deleted data', () => {
    const data = { exams: [exam('a', '2026-11-12')] }
    expect(remindersFor({ ...data, reminders: { exams: false } }, '2026-11-11')).toEqual([])
    expect(remindersFor(data, '2026-11-11').map((r) => r.url)).toEqual(['/exams'])
    expect(remindersFor({ exams: { $deleted: true } }, '2026-11-11')).toEqual([])
    expect(prefsFrom(undefined).hour).toBe(8)
    expect(prefsFrom(undefined).chat).toBe(true)
    expect(prefsFrom({ chat: false }).chat).toBe(false)
    expect(prefsFrom(undefined).announcements).toBe(true)
    expect(prefsFrom({ announcements: false }).announcements).toBe(false)
  })

  it('writes reply alerts, keeping anonymous replies anonymous', () => {
    const post = { id: 'p1', course_code: 'DANT221' }
    const named = replyAlert({ body: 'Look at the  cusp\nshape', photos: [], author_name: 'Ali' }, post)
    expect(named).toEqual({ title: 'New reply · DANT221', body: 'Ali: Look at the cusp shape', url: '/chat/post/p1', tag: 'reply:p1' })
    expect(replyAlert({ body: '', photos: ['x.jpg'], author_name: null }, post).body).toBe('A classmate: sent a photo')
    expect(replyAlert({ body: 'x'.repeat(200), photos: [], author_name: null }, post).body.length).toBeLessThan(130)
  })

  it('works out the local date and hour in Beirut', () => {
    // 10 Nov 2026 22:30 UTC = 11 Nov 00:30 in Beirut (UTC+2)
    expect(localNow('Asia/Beirut', new Date('2026-11-10T22:30:00Z'))).toEqual({ date: '2026-11-11', hour: 0 })
    expect(localNow('Not/AZone', new Date('2026-11-11T06:00:00Z')).hour).toBe(8)
  })
})
