import { describe, expect, it } from 'vitest'
import { permanentTeeth, primaryTeeth } from './teeth'

const byFdi = (n: number) => [...permanentTeeth, ...primaryTeeth].find((t) => t.fdi === n)!

describe('tooth numbering', () => {
  it('maps FDI to Universal correctly', () => {
    const expected: [number, string][] = [
      [18, '1'], [11, '8'], [21, '9'], [28, '16'], [38, '17'], [31, '24'], [41, '25'],
      [36, '19'], [46, '30'], [48, '32'], [55, 'A'], [51, 'E'], [61, 'F'], [65, 'J'],
      [75, 'K'], [71, 'O'], [81, 'P'], [85, 'T'],
    ]
    for (const [fdi, uni] of expected) expect(byFdi(fdi).universal, `FDI ${fdi}`).toBe(uni)
  })

  it('names teeth by arch and side', () => {
    expect(byFdi(36).name).toBe('Mandibular left first molar')
    expect(byFdi(13).name).toBe('Maxillary right canine')
    expect(permanentTeeth).toHaveLength(32)
    expect(primaryTeeth).toHaveLength(20)
  })
})
