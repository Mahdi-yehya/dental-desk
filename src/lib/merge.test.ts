import { describe, expect, it } from 'vitest'
import { planMerge, TOMBSTONE, type RemoteRow, type Side } from './merge'

const at = (ms: number) => new Date(ms).toISOString()
const local = (o: Record<string, Side>) => new Map(Object.entries(o))
const skip = new Set(['timer'])

describe('sync merge', () => {
  it('a new device with nothing downloads everything', () => {
    const remote: RemoteRow[] = [{ key: 'semesters', value: [1], updated_at: at(1000) }]
    const p = planMerge(local({}), remote, skip)
    expect(p.pull).toEqual([{ key: 'semesters', value: [1], t: 1000 }])
    expect(p.push).toEqual([])
  })

  it('data saved before sync existed is uploaded on first sign-in', () => {
    const p = planMerge(local({ semesters: { exists: true, t: 0 } }), [], skip)
    expect(p.push).toEqual(['semesters'])
  })

  it('the newer side wins', () => {
    const remote: RemoteRow[] = [
      { key: 'exams', value: ['cloud'], updated_at: at(2000) },
      { key: 'todos', value: ['cloud'], updated_at: at(1000) },
    ]
    const p = planMerge(local({ exams: { exists: true, t: 1500 }, todos: { exists: true, t: 3000 } }), remote, skip)
    expect(p.pull.map((x) => x.key)).toEqual(['exams'])
    expect(p.push).toEqual(['todos'])
  })

  it('a delete on another device removes it here', () => {
    const remote: RemoteRow[] = [{ key: 'cards', value: TOMBSTONE, updated_at: at(5000) }]
    const p = planMerge(local({ cards: { exists: true, t: 4000 } }), remote, skip)
    expect(p.pull).toEqual([{ key: 'cards', value: undefined, t: 5000 }])
  })

  it('a delete here is sent up', () => {
    const remote: RemoteRow[] = [{ key: 'cards', value: ['x'], updated_at: at(4000) }]
    const p = planMerge(local({ cards: { exists: false, t: 6000 } }), remote, skip)
    expect(p.push).toEqual(['cards'])
  })

  it('first sign-in on a device: her account wins over new device data, device-only data goes up', () => {
    const remote: RemoteRow[] = [{ key: 'semesters', value: ['real grades'], updated_at: at(1000) }]
    const p = planMerge(local({ semesters: { exists: true, t: 9000 }, theme: { exists: true, t: 9000 } }), remote, skip, true)
    expect(p.pull).toEqual([{ key: 'semesters', value: ['real grades'], t: 1000 }])
    expect(p.push).toEqual(['theme'])
  })

  it('same version on both sides does nothing, and device-only keys are skipped', () => {
    const remote: RemoteRow[] = [{ key: 'decks', value: [], updated_at: at(7000) }]
    const p = planMerge(local({ decks: { exists: true, t: 7000 }, timer: { exists: true, t: 9000 } }), remote, skip)
    expect(p).toEqual({ pull: [], push: [] })
  })
})
