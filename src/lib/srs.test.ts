import { describe, expect, it } from 'vitest'
import { isDue, newSrs, review } from './srs'

const today = '2026-11-10'

describe('srs', () => {
  it('new cards are due today', () => {
    expect(isDue(newSrs(today), today)).toBe(true)
  })

  it('good ratings grow the interval 1 → 3 → ease-multiplied', () => {
    let s = review(newSrs(today), 'good', today)
    expect(s.interval).toBe(1)
    expect(s.due).toBe('2026-11-11')
    s = review(s, 'good', today)
    expect(s.interval).toBe(3)
    s = review(s, 'good', today)
    expect(s.interval).toBe(8) // round(3 * 2.5)
  })

  it('again resets progress and lowers ease, never below 1.3', () => {
    let s = review(review(newSrs(today), 'good', today), 'good', today)
    s = review(s, 'again', today)
    expect(s.reps).toBe(0)
    expect(s.interval).toBe(0)
    expect(s.due).toBe(today)
    for (let i = 0; i < 20; i++) s = review(s, 'again', today)
    expect(s.ease).toBe(1.3)
  })

  it('easy jumps further than good', () => {
    const base = review(review(newSrs(today), 'good', today), 'good', today)
    expect(review(base, 'easy', today).interval).toBeGreaterThan(review(base, 'good', today).interval)
  })
})
