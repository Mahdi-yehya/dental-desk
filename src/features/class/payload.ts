import { todayKey } from '../../lib/dates'
import { uid } from '../../lib/id'
import { newSrs } from '../../lib/srs'
import type { Deck, Flashcard } from '../flashcards/store'

/**
 * Pure logic for shared decks: what gets shared (cards only, never study progress),
 * whether the author has unshared edits, and how a saved copy takes an update
 * while keeping the student's own progress.
 */
export interface SharedCard {
  id: string
  front: string
  back: string
}

/** The cards a deck shares, oldest first, so the order is stable. */
export function deckPayload(deckId: string, cards: Flashcard[]): SharedCard[] {
  return cards
    .filter((c) => c.deckId === deckId)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((c) => ({ id: c.sourceId ?? c.id, front: c.front, back: c.back }))
}

/** A short fingerprint of what was shared, to spot edits made since (works offline). */
export function fingerprint(title: string, cards: SharedCard[]) {
  const s = JSON.stringify([title, cards.map((c) => [c.id, c.front, c.back])])
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

export interface UpdateDiff {
  added: SharedCard[]
  changed: SharedCard[]
  removed: Flashcard[]
}

/** What an update would bring into a saved deck. Cards the student wrote themselves are never touched. */
export function diffUpdate(deckId: string, cards: Flashcard[], incoming: SharedCard[]): UpdateDiff {
  const mine = cards.filter((c) => c.deckId === deckId && c.sourceId)
  const bySource = new Map(mine.map((c) => [c.sourceId!, c]))
  const incomingIds = new Set(incoming.map((c) => c.id))
  const added: SharedCard[] = []
  const changed: SharedCard[] = []
  for (const s of incoming) {
    const local = bySource.get(s.id)
    if (!local) added.push(s)
    else if (local.front !== s.front || local.back !== s.back) changed.push(s)
  }
  const removed = mine.filter((c) => !incomingIds.has(c.sourceId!))
  return { added, changed, removed }
}

export const diffSize = (d: UpdateDiff) => d.added.length + d.changed.length + d.removed.length

/** "3 new, 1 fixed, 2 removed" */
export function diffLabel(d: UpdateDiff) {
  const parts = [
    d.added.length && `${d.added.length} new`,
    d.changed.length && `${d.changed.length} fixed`,
    d.removed.length && `${d.removed.length} removed`,
  ].filter(Boolean)
  return parts.join(', ')
}

/** Applies an update: new cards start fresh, fixed cards keep their progress. */
export function applyUpdate(deckId: string, cards: Flashcard[], incoming: SharedCard[], today = todayKey()): Flashcard[] {
  const d = diffUpdate(deckId, cards, incoming)
  const fixes = new Map(d.changed.map((c) => [c.id, c]))
  const gone = new Set(d.removed.map((c) => c.id))
  const now = Date.now()
  const kept = cards
    .filter((c) => !gone.has(c.id))
    .map((c) => {
      const fix = c.deckId === deckId && c.sourceId ? fixes.get(c.sourceId) : undefined
      return fix ? { ...c, front: fix.front, back: fix.back } : c
    })
  const added = d.added.map((s, i) => ({ id: uid(), deckId, sourceId: s.id, front: s.front, back: s.back, srs: newSrs(today), createdAt: now + i }))
  return [...kept, ...added]
}

/** A classmate's deck saved as the student's own, with fresh study progress. */
export function savedCopy(
  shared: { id: string; title: string; course_code: string; course_name: string; version: number; author_name: string | null; cards: SharedCard[] },
  today = todayKey(),
): { deck: Deck; cards: Flashcard[] } {
  const deck: Deck = {
    id: uid(),
    name: shared.title,
    subject: shared.course_name,
    createdAt: Date.now(),
    source: { id: shared.id, version: shared.version, author: shared.author_name ?? undefined, courseCode: shared.course_code },
  }
  const now = Date.now()
  const cards = shared.cards.map((s, i) => ({ id: uid(), deckId: deck.id, sourceId: s.id, front: s.front, back: s.back, srs: newSrs(today), createdAt: now + i }))
  return { deck, cards }
}
