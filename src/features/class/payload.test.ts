import { describe, expect, it } from 'vitest'
import type { Flashcard } from '../flashcards/store'
import { newSrs } from '../../lib/srs'
import { applyUpdate, deckPayload, diffLabel, diffUpdate, fingerprint, savedCopy } from './payload'
import { courseOptions, guessCode, isCode } from './courses'

const card = (id: string, deckId: string, front: string, back: string, extra: Partial<Flashcard> = {}): Flashcard => ({
  id,
  deckId,
  front,
  back,
  srs: newSrs('2026-11-01'),
  createdAt: Number(id.replace(/\D/g, '')) || 0,
  ...extra,
})

describe('sharing a deck', () => {
  const cards = [card('c2', 'd', 'Q2', 'A2'), card('c1', 'd', 'Q1', 'A1'), card('x1', 'other', 'X', 'Y')]

  it('shares only that deck’s cards, oldest first, without study progress', () => {
    const p = deckPayload('d', cards)
    expect(p).toEqual([
      { id: 'c1', front: 'Q1', back: 'A1' },
      { id: 'c2', front: 'Q2', back: 'A2' },
    ])
    expect(p[0]).not.toHaveProperty('srs')
  })

  it('spots edits made since sharing', () => {
    const before = fingerprint('Molars', deckPayload('d', cards))
    expect(fingerprint('Molars', deckPayload('d', cards))).toBe(before)
    const edited = cards.map((c) => (c.id === 'c1' ? { ...c, back: 'A1 fixed' } : c))
    expect(fingerprint('Molars', deckPayload('d', edited))).not.toBe(before)
    expect(fingerprint('Molars renamed', deckPayload('d', cards))).not.toBe(before)
  })
})

describe('taking an update to a saved deck', () => {
  const shared = { id: 's', title: 'Molars', course_code: 'DANT221', course_name: 'Dental Anatomy', version: 1, author_name: 'Sara', cards: [
    { id: 'a', front: 'Q1', back: 'A1' },
    { id: 'b', front: 'Q2', back: 'A2' },
    { id: 'c', front: 'Q3', back: 'A3' },
  ] }

  it('a saved copy starts fresh and remembers where it came from', () => {
    const { deck, cards } = savedCopy(shared, '2026-11-15')
    expect(deck.source).toEqual({ id: 's', version: 1, author: 'Sara', courseCode: 'DANT221' })
    expect(cards.map((c) => c.sourceId)).toEqual(['a', 'b', 'c'])
    expect(cards.every((c) => c.deckId === deck.id && c.srs.reps === 0)).toBe(true)
  })

  it('brings new and fixed cards, drops removed ones, keeps progress and the student’s own cards', () => {
    const { deck, cards } = savedCopy(shared, '2026-11-15')
    const studied = cards.map((c) => (c.sourceId === 'a' ? { ...c, srs: { ...c.srs, reps: 4, interval: 9 } } : c))
    const own = card('own1', deck.id, 'My card', 'Mine')
    const local = [...studied, own]
    const incoming = [
      { id: 'a', front: 'Q1', back: 'A1 fixed' },
      { id: 'b', front: 'Q2', back: 'A2' },
      { id: 'd', front: 'Q4', back: 'A4' },
    ]
    const d = diffUpdate(deck.id, local, incoming)
    expect(diffLabel(d)).toBe('1 new, 1 fixed, 1 removed')

    const next = applyUpdate(deck.id, local, incoming, '2026-11-16')
    const a = next.find((c) => c.sourceId === 'a')!
    expect(a.back).toBe('A1 fixed')
    expect(a.srs.reps).toBe(4)
    expect(next.some((c) => c.sourceId === 'c')).toBe(false)
    expect(next.find((c) => c.sourceId === 'd')?.srs.reps).toBe(0)
    expect(next.some((c) => c.id === 'own1')).toBe(true)
    // taking it twice changes nothing more
    expect(diffUpdate(deck.id, next, incoming)).toEqual({ added: [], changed: [], removed: [] })
  })
})

describe('course codes', () => {
  it('accepts official codes only', () => {
    expect(isCode('DANT221')).toBe(true)
    expect(isCode('dant 221')).toBe(true)
    expect(isCode('Dental')).toBe(false)
  })

  it('guesses a deck’s course from its subject, preferring the student’s own courses', () => {
    const semesters = [{ id: 's', name: 'S1', courses: [{ id: 'c', code: 'PHYL221', name: 'Physiology', credits: 2, mode: 'marks' as const }] }]
    expect(guessCode('physiology', semesters)).toBe('PHYL221')
    expect(guessCode('Dental Anatomy', semesters)).toBe('DANT221')
    expect(guessCode('Something else', semesters)).toBeUndefined()
    const { mine, all } = courseOptions(semesters)
    expect(mine).toEqual([{ code: 'PHYL221', title: 'Physiology' }])
    expect(all.some((c) => c.code === 'PHYL221')).toBe(false)
  })
})
