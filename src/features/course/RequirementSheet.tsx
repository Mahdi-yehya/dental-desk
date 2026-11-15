import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { Minus, Plus, Trash2, X } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Input, Label } from '../../components/ui/Field'
import { fromKey, todayKey } from '../../lib/dates'
import { uid } from '../../lib/id'
import type { Requirement } from './requirements'

interface Props {
  open: boolean
  onClose: () => void
  /** set when editing */
  requirement?: Requirement
  onSave: (r: Requirement) => void
  onDelete?: (r: Requirement) => void
}

const blank = (): Requirement => ({ id: uid(), name: '', target: 1, done: [] })

/** Add or change a requirement, and see (or fix) each one logged. */
export function RequirementSheet({ open, onClose, requirement, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState<Requirement>(blank)
  useEffect(() => {
    if (open) setDraft(requirement ?? blank())
  }, [open, requirement])

  const set = (patch: Partial<Requirement>) => setDraft((d) => ({ ...d, ...patch }))
  const valid = draft.name.trim().length > 0 && draft.target >= 1

  return (
    <Modal open={open} onClose={onClose} title={requirement ? 'Requirement' : 'Add requirement'}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          onSave({ ...draft, name: draft.name.trim() })
          onClose()
        }}
        className="space-y-5"
      >
        <Label label="What is it?">
          <Input value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Class II amalgam preparation" autoFocus={!requirement} />
        </Label>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">How many are needed?</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Fewer"
                onClick={() => set({ target: Math.max(1, draft.target - 1) })}
                className="flex size-11 cursor-pointer items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-transform active:scale-90"
              >
                <Minus size={16} />
              </button>
              <span className="w-10 text-center font-display text-3xl tabular-nums">{draft.target}</span>
              <button
                type="button"
                aria-label="More"
                onClick={() => set({ target: Math.min(99, draft.target + 1) })}
                className="flex size-11 cursor-pointer items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-transform active:scale-90"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
          <Label label="Deadline (optional)">
            <Input type="date" value={draft.due ?? ''} onChange={(e) => set({ due: e.target.value || undefined })} className="w-44" />
          </Label>
        </div>

        {requirement && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-muted">
                Done so far · {draft.done.length}/{draft.target}
              </p>
              <button
                type="button"
                onClick={() => set({ done: [...draft.done, { id: uid(), date: todayKey() }] })}
                className="flex cursor-pointer items-center gap-1 text-xs font-bold text-brand-700 hover:text-ink"
              >
                <Plus size={13} /> Log one
              </button>
            </div>
            {draft.done.length === 0 ? (
              <p className="rounded-xl bg-brand-50 px-3 py-2.5 text-sm text-muted">Nothing logged yet.</p>
            ) : (
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {draft.done.map((l, i) => (
                  <li key={l.id} className="flex items-center gap-2 px-3 py-2">
                    <span className="w-6 text-xs font-bold text-muted tabular-nums">{i + 1}</span>
                    <input
                      type="date"
                      value={l.date}
                      onChange={(e) => set({ done: draft.done.map((x) => (x.id === l.id ? { ...x, date: e.target.value || x.date } : x)) })}
                      aria-label={`Date of number ${i + 1}`}
                      className="w-[8.5rem] rounded-lg bg-transparent px-1 text-base tabular-nums lg:text-sm focus:outline-none"
                      title={format(fromKey(l.date), 'EEEE d MMMM')}
                    />
                    <input
                      value={l.note ?? ''}
                      onChange={(e) => set({ done: draft.done.map((x) => (x.id === l.id ? { ...x, note: e.target.value || undefined } : x)) })}
                      placeholder="Note, e.g. signed by Dr. …"
                      aria-label={`Note for number ${i + 1}`}
                      className="min-w-0 flex-1 bg-transparent text-base lg:text-sm placeholder:text-muted/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={`Remove number ${i + 1}`}
                      onClick={() => set({ done: draft.done.filter((x) => x.id !== l.id) })}
                      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-brand-50 hover:text-ink"
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          {requirement && onDelete && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              icon={<Trash2 size={16} />}
              aria-label="Delete requirement"
              onClick={() => {
                onDelete(requirement)
                onClose()
              }}
            />
          )}
          <Button type="submit" size="lg" className="flex-1" disabled={!valid}>
            {requirement ? 'Save changes' : 'Add requirement'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
