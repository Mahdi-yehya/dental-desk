import { useCallback, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { format } from 'date-fns'
import { NotebookPen, Plus } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { courseText } from '../../data/course'
import { uid } from '../../lib/id'
import { undoable } from '../../lib/toast'
import { newNote, notePreview, notesKey, noteTitle, removeNote, saveNote, sortNotes, type Note } from './notes'
import { useNotes } from './store'
import { FilesSection } from './FilesSection'
import { NoteEditor } from './NoteEditor'

/** A course's notes and its files. */
export function NotesTab({ courseId }: { courseId: string }) {
  const [notes, setNotes] = useNotes(courseId)
  const [editing, setEditing] = useState<Note>()
  const list = sortNotes(notes)

  const save = useCallback((n: Note) => setNotes((all) => saveNote(all, n)), [setNotes])
  const remove = (n: Note) => {
    if (!notes.some((x) => x.id === n.id)) return // a new note that was never written
    undoable(`Deleted “${noteTitle(n)}”`, [notesKey(courseId)], () => setNotes((all) => removeNote(all, n.id)))
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <Card>
        <CardTitle
          action={
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setEditing(newNote(uid()))}>
              {courseText.notes.newNote}
            </Button>
          }
        >
          {courseText.notes.title}
        </CardTitle>
        {list.length === 0 ? (
          <button
            onClick={() => setEditing(newNote(uid()))}
            className="flex w-full cursor-pointer flex-col items-center rounded-2xl border border-dashed border-brand-300 px-6 py-10 text-center transition-colors hover:bg-brand-50"
          >
            <NotebookPen size={20} className="text-brand-500" />
            <p className="mt-2 font-semibold">Write your first note</p>
            <p className="mt-1 max-w-xs text-xs text-muted">{courseText.notes.empty}</p>
          </button>
        ) : (
          <ul className="-mx-2 space-y-1">
            <AnimatePresence initial={false}>
              {list.map((n) => (
                <motion.li key={n.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
                  <button
                    onClick={() => setEditing(n)}
                    className="group w-full cursor-pointer rounded-2xl px-3 py-3 text-left transition-colors hover:bg-brand-50"
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-semibold">{noteTitle(n)}</span>
                      <span className="shrink-0 text-[11px] text-muted tabular-nums">{format(n.updatedAt, 'd MMM')}</span>
                    </span>
                    {notePreview(n) && <span className="mt-0.5 block truncate text-sm text-muted">{notePreview(n)}</span>}
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Card>

      <FilesSection courseId={courseId} />

      <NoteEditor open={!!editing} note={editing} onSave={save} onDelete={remove} onClose={() => setEditing(undefined)} />
    </div>
  )
}
