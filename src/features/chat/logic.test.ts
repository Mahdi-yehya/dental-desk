import { describe, expect, it } from 'vitest'
import { cleanMcq, isUnread, pruneSeen, timeAgo, titleOf } from './logic'
import { courseOptions, guessCode, isCode } from './courses'

describe('unread threads', () => {
  const t = (last: string | null) => ({ post_id: 'p', last_reply_at: last })
  it('is unread when a reply came after the last look', () => {
    expect(isUnread(t('2026-11-15T10:00:00Z'), { p: '2026-11-15T09:00:00Z' })).toBe(true)
    expect(isUnread(t('2026-11-15T10:00:00Z'), { p: '2026-11-15T10:00:00Z' })).toBe(false)
    expect(isUnread(t('2026-11-15T10:00:00Z'), {})).toBe(true)
    expect(isUnread(t(null), {})).toBe(false)
  })
  it('forgets threads the student left', () => {
    expect(pruneSeen({ a: 'x', b: 'y' }, ['b'])).toEqual({ b: 'y' })
  })
})

describe('time labels', () => {
  const now = Date.parse('2026-11-15T12:00:00Z')
  it('reads like a chat app', () => {
    expect(timeAgo('2026-11-15T11:59:30Z', now)).toBe('now')
    expect(timeAgo('2026-11-15T11:55:00Z', now)).toBe('5m')
    expect(timeAgo('2026-11-15T09:00:00Z', now)).toBe('3h')
    expect(timeAgo('2026-11-14T10:00:00Z', now)).toBe('yesterday')
    expect(timeAgo('2026-11-12T12:00:00Z', now)).toBe('3d')
    expect(timeAgo('2026-11-01T12:00:00Z', now)).toBe('1 Nov')
    expect(timeAgo('2025-11-01T12:00:00Z', now)).toBe('1 Nov 2025')
  })
})

describe('titles and questions', () => {
  it('uses the first line of a post', () => {
    expect(titleOf('\n  How do I tell 14 from 15?  \nMore details')).toBe('How do I tell 14 from 15?')
    expect(titleOf('x'.repeat(200)).length).toBe(110)
  })
  it('drops empty options and keeps the right answer pointing at the same option', () => {
    expect(cleanMcq(['A', '', 'C', 'D'], 2)).toEqual({ options: ['A', 'C', 'D'], correct: 1 })
    expect(cleanMcq(['A', '', ''], 0)).toBeUndefined()
    expect(cleanMcq(['A', 'B'], undefined)).toBeUndefined()
    expect(cleanMcq(['A', 'B'], 1)).toEqual({ options: ['A', 'B'], correct: 1 })
  })
})

describe('course codes', () => {
  it('accepts official codes only', () => {
    expect(isCode('DANT221')).toBe(true)
    expect(isCode('dant 221')).toBe(true)
    expect(isCode('Dental')).toBe(false)
  })
  it('lists the student’s own courses first', () => {
    const semesters = [{ id: 's', name: 'S1', courses: [{ id: 'c', code: 'PHYL221', name: 'Physiology', credits: 2, mode: 'marks' as const }] }]
    expect(guessCode('physiology', semesters)).toBe('PHYL221')
    const { mine, all } = courseOptions(semesters)
    expect(mine).toEqual([{ code: 'PHYL221', title: 'Physiology' }])
    expect(all.some((c) => c.code === 'PHYL221')).toBe(false)
    expect(all.some((c) => c.code === 'DANT221')).toBe(true)
  })
})
