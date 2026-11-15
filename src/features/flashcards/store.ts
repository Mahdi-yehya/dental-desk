import { usePersistentState } from '../../hooks/usePersistentState'
import { todayKey } from '../../lib/dates'
import { uid } from '../../lib/id'
import { isDue, newSrs, type SrsState } from '../../lib/srs'
import { permanentTeeth } from '../../data/teeth'

export interface Deck {
  id: string
  name: string
  subject?: string
  createdAt: number
  /** the student shared this deck with the class */
  shared?: {
    id: string
    courseCode: string
    /** fingerprint of what was last sent, to spot edits not shared yet */
    fingerprint: string
  }
  /** saved from a classmate's shared deck */
  source?: {
    id: string
    /** the shared version this copy is up to date with */
    version: number
    author?: string
    courseCode: string
  }
}

export interface Flashcard {
  id: string
  deckId: string
  /** the card's id in the shared deck it came from */
  sourceId?: string
  front: string
  back: string
  srs: SrsState
  createdAt: number
}

export const useDecks = () => usePersistentState<Deck[]>('decks', [])
export const useCards = () => usePersistentState<Flashcard[]>('cards', [])

export const makeCard = (deckId: string, front: string, back: string): Flashcard => ({
  id: uid(),
  deckId,
  front,
  back,
  srs: newSrs(todayKey()),
  createdAt: Date.now(),
})

export const dueCards = (cards: Flashcard[], deckId?: string, today = todayKey()) =>
  cards.filter((c) => (!deckId || c.deckId === deckId) && isDue(c.srs, today))

/** Builds an accurate numbering deck straight from the tooth chart data. */
export function toothNumberingDeck(): { deck: Deck; cards: Flashcard[] } {
  const deck: Deck = { id: uid(), name: 'Tooth numbering', subject: 'Dental Anatomy', createdAt: Date.now() }
  const cards = permanentTeeth.map((t) =>
    makeCard(deck.id, `FDI ${t.fdi}`, `${t.name}\nUniversal ${t.universal}`),
  )
  return { deck, cards }
}
