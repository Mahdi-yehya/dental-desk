import { beforeEach, describe, expect, it } from 'vitest'
import { getValue, peekValue, setValue } from './storage'
import { getToast, undoable } from './toast'

describe('undo', () => {
  beforeEach(() => setValue('things', ['a', 'b', 'c']))

  it('applies the delete and restores it on undo', () => {
    undoable('Removed b', ['things'], () => setValue('things', ['a', 'c']))
    expect(getValue('things', [])).toEqual(['a', 'c'])
    expect(getToast()?.message).toBe('Removed b')
    getToast()!.undo!()
    expect(getValue('things', [])).toEqual(['a', 'b', 'c'])
    expect(getToast()).toBeNull()
  })

  it('restores several keys at once (a deck and its cards)', () => {
    setValue('decks', [{ id: 'd' }])
    setValue('cards', [{ deckId: 'd' }, { deckId: 'x' }])
    undoable('Deleted deck', ['decks', 'cards'], () => {
      setValue('decks', [])
      setValue('cards', [{ deckId: 'x' }])
    })
    getToast()!.undo!()
    expect(getValue('decks', [])).toHaveLength(1)
    expect(getValue('cards', [])).toHaveLength(2)
  })
  it('undo on a never-saved key brings its default back', () => {
    expect(peekValue('fresh')).toBeUndefined()
    undoable('Removed x', ['fresh'], () => setValue('fresh', ['only']))
    getToast()!.undo!()
    expect(peekValue('fresh')).toBeUndefined()
    expect(getValue('fresh', ['default'])).toEqual(['default'])
  })
})
