/** A course's notes: plain text, saved on the device and synced like everything else. */
export interface Note {
  id: string
  title: string
  body: string
  updatedAt: number
}

/** one storage key per course, so editing one course's notes never overwrites another's */
export const notesKey = (courseId: string) => `notes:${courseId}`

export const newNote = (id: string, now = Date.now()): Note => ({ id, title: '', body: '', updatedAt: now })

export const isEmptyNote = (n: Note) => !n.title.trim() && !n.body.trim()

/** Adds or replaces a note. Empty notes are dropped, so an abandoned "New note" leaves nothing behind. */
export function saveNote(notes: Note[], note: Note, now = Date.now()): Note[] {
  const rest = notes.filter((n) => n.id !== note.id)
  if (isEmptyNote(note)) return rest
  return [{ ...note, updatedAt: now }, ...rest]
}

export const removeNote = (notes: Note[], id: string) => notes.filter((n) => n.id !== id)

export const sortNotes = (notes: Note[]) => [...notes].sort((a, b) => b.updatedAt - a.updatedAt)

/** The title, or the first line of the text when there's no title. */
export function noteTitle(n: Note) {
  if (n.title.trim()) return n.title.trim()
  const first = n.body.trim().split('\n')[0]?.trim()
  return first ? first.slice(0, 60) : 'Untitled note'
}

/** One line of the text under the title. */
export function notePreview(n: Note) {
  const lines = n.body.trim().split('\n').map((l) => l.trim()).filter(Boolean)
  const text = n.title.trim() ? lines : lines.slice(1)
  return text.join(' · ').slice(0, 120)
}
