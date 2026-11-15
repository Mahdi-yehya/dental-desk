import { describe, expect, it } from 'vitest'
import { newNote, noteTitle, notePreview, removeNote, saveNote, sortNotes } from './notes'
import { dueSoon, isComplete, logOne, progress, removeRequirement, unlog, upsertRequirement, type Requirement } from './requirements'

describe('notes', () => {
  it('saves new notes at the top and drops empty ones', () => {
    const a = { ...newNote('a', 1), title: 'Anatomy' }
    let notes = saveNote([], a, 10)
    expect(notes).toHaveLength(1)
    expect(notes[0].updatedAt).toBe(10)
    notes = saveNote(notes, newNote('b', 2), 20)
    expect(notes).toHaveLength(1)
    notes = saveNote(notes, { ...notes[0], title: '' }, 30)
    expect(notes).toHaveLength(0)
  })

  it('uses the first line as the title when there is none', () => {
    const n = { ...newNote('a'), body: 'Cranial nerves\nV has three branches\n\nVII facial' }
    expect(noteTitle(n)).toBe('Cranial nerves')
    expect(notePreview(n)).toBe('V has three branches · VII facial')
    expect(noteTitle(newNote('x'))).toBe('Untitled note')
  })

  it('sorts newest first and removes by id', () => {
    const notes = [
      { ...newNote('a', 1), title: 'old' },
      { ...newNote('b', 5), title: 'new' },
    ]
    expect(sortNotes(notes).map((n) => n.id)).toEqual(['b', 'a'])
    expect(removeNote(notes, 'a').map((n) => n.id)).toEqual(['b'])
  })
})

describe('requirements', () => {
  const prep: Requirement = { id: 'r1', name: 'Class I preparation', target: 3, done: [] }
  const crown: Requirement = { id: 'r2', name: 'Crown', target: 2, due: '2026-11-15', done: [] }

  it('logs and unlogs work, and caps extra logs in the totals', () => {
    let r = logOne(prep, { id: 'l1', date: '2026-11-10' })
    r = logOne(r, { id: 'l2', date: '2026-11-11' })
    expect(isComplete(r)).toBe(false)
    r = logOne(logOne(r, { id: 'l3', date: '2026-11-11' }), { id: 'l4', date: '2026-11-11' })
    expect(isComplete(r)).toBe(true)
    expect(progress([r, crown])).toMatchObject({ done: 3, target: 5 })
    expect(unlog(r, 'l1').done.map((l) => l.id)).toEqual(['l2', 'l3', 'l4'])
  })

  it('adds, replaces and removes requirements', () => {
    let list = upsertRequirement([], prep)
    list = upsertRequirement(list, { ...prep, target: 5 })
    expect(list).toHaveLength(1)
    expect(list[0].target).toBe(5)
    expect(removeRequirement(list, 'r1')).toEqual([])
  })

  it('lists unfinished requirements due within a week, overdue first', () => {
    const late: Requirement = { id: 'r3', name: 'Denture', target: 1, due: '2026-11-08', done: [] }
    const far: Requirement = { id: 'r4', name: 'Bridge', target: 1, due: '2026-12-30', done: [] }
    const finished: Requirement = { id: 'r5', name: 'Wax-up', target: 1, due: '2026-11-12', done: [{ id: 'x', date: '2026-11-09' }] }
    const items = dueSoon([{ courseId: 'c1', reqs: [crown, late, far, finished, prep] }], '2026-11-11')
    expect(items.map((i) => [i.requirement.id, i.days])).toEqual([
      ['r3', -3],
      ['r2', 4],
    ])
  })
})
