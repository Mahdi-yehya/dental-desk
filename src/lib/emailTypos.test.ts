import { describe, expect, it } from 'vitest'
import { suggestEmail } from './emailTypos'

describe('suggestEmail', () => {
  it('fixes BAU addresses with the parts mixed up', () => {
    expect(suggestEmail('jtf084@student.edu.bau.lb')).toBe('jtf084@student.bau.edu.lb')
    expect(suggestEmail('abc123@student.bau.lb')).toBe('abc123@student.bau.edu.lb')
    expect(suggestEmail('abc123@bau.edu')).toBe('abc123@bau.edu.lb')
  })

  it('fixes small typos in common domains', () => {
    expect(suggestEmail('nour@gmail.con')).toBe('nour@gmail.com')
    expect(suggestEmail('nour@gmial.com')).toBe('nour@gmail.com')
    expect(suggestEmail('nour@gmail.co')).toBe('nour@gmail.com')
    expect(suggestEmail('nour@hotmial.com')).toBe('nour@hotmail.com')
    expect(suggestEmail('nour@icloud.co')).toBe('nour@icloud.com')
  })

  it('leaves right and unknown addresses alone', () => {
    expect(suggestEmail('moa029@student.bau.edu.lb')).toBeUndefined()
    expect(suggestEmail('Nour@Gmail.com')).toBeUndefined()
    expect(suggestEmail('someone@company.org')).toBeUndefined()
    expect(suggestEmail('half@gmai')).toBeUndefined()
    expect(suggestEmail('nope')).toBeUndefined()
    expect(suggestEmail('a@ymail.com')).toBeUndefined()
    expect(suggestEmail('a@hotmail.fr')).toBeUndefined()
    expect(suggestEmail('a@msn.com')).toBeUndefined()
  })
})
