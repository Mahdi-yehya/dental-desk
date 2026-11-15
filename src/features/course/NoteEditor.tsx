import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Trash2 } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { isEmptyNote, type Note } from './notes'

interface Props {
  open: boolean
  note?: Note
  onSave: (note: Note) => void
  onDelete: (note: Note) => void
  onClose: () => void
}

const SAVE_AFTER_MS = 600

/** Write a note. It saves itself a moment after you stop typing, and again when you close it. */
export function NoteEditor({ open, note, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState<Note | undefined>(note)
  const [saved, setSaved] = useState(true)
  const body = useRef<HTMLTextAreaElement>(null)
  const pending = useRef<Note | undefined>(undefined)

  // a fresh copy each time a note is opened
  useEffect(() => {
    if (open) {
      setDraft(note)
      setSaved(true)
      pending.current = undefined
    }
    // only when opening, not on every save of the same note
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, note?.id])

  // the text area grows with what's written
  useLayoutEffect(() => {
    const el = body.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(el.scrollHeight, 220)}px`
  }, [draft?.body, open])

  // save a moment after typing stops
  useEffect(() => {
    if (!pending.current) return
    const t = setTimeout(() => {
      if (pending.current) onSave(pending.current)
      pending.current = undefined
      setSaved(true)
    }, SAVE_AFTER_MS)
    return () => clearTimeout(t)
  }, [draft, onSave])

  const change = (patch: Partial<Note>) =>
    setDraft((d) => {
      if (!d) return d
      const next = { ...d, ...patch }
      pending.current = next
      setSaved(false)
      return next
    })

  const close = () => {
    if (pending.current) onSave(pending.current)
    else if (draft && isEmptyNote(draft)) onSave(draft) // an empty note is dropped
    pending.current = undefined
    onClose()
  }

  return (
    <Modal open={open} onClose={close} title={note && (note.title || note.body) ? 'Note' : 'New note'} wide>
      {draft && (
        <>
          <input
            value={draft.title}
            onChange={(e) => change({ title: e.target.value })}
            placeholder="Title"
            aria-label="Note title"
            className="-mt-1 w-full bg-transparent font-display text-2xl placeholder:text-muted/60 focus:outline-none"
            autoFocus={!draft.title && !draft.body}
          />
          <textarea
            ref={body}
            value={draft.body}
            onChange={(e) => change({ body: e.target.value })}
            placeholder="Start writing…"
            aria-label="Note"
            className="mt-3 w-full resize-none bg-transparent text-base leading-relaxed lg:text-[15px] placeholder:text-muted/60 focus:outline-none"
          />
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
            <span className="flex h-5 items-center gap-1.5 text-xs font-semibold text-muted" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {saved ? (
                  <motion.span key="saved" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-1">
                    <Check size={13} /> Saved
                  </motion.span>
                ) : (
                  <motion.span key="saving" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    Saving…
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 size={14} />}
                onClick={() => {
                  pending.current = undefined
                  onDelete(draft)
                  onClose()
                }}
              >
                Delete
              </Button>
              <Button size="sm" onClick={close}>
                Done
              </Button>
            </div>
          </div>
        </>
      )}
    </Modal>
  )
}
