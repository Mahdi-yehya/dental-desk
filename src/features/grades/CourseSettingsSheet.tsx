import { useEffect, useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Input, Label, Select } from '../../components/ui/Field'
import { Tabs } from '../../components/ui/Tabs'
import { gradeScale } from '../../data/gradeScale'
import type { Course, CourseMode } from '../../lib/gpa'

interface Props {
  open: boolean
  onClose: () => void
  course: Course
  onSave: (c: Course) => void
  onDelete: () => void
}

/** The things you rarely change: name, credits, and how the course is graded. */
export function CourseSettingsSheet({ open, onClose, course, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState(course)
  useEffect(() => {
    if (open) setDraft(course)
  }, [open, course])

  const set = (patch: Partial<Course>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <Modal open={open} onClose={onClose} title="Course settings">
      <div className="space-y-5">
        <Label label="Name">
          <Input value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Course name" />
        </Label>

        <Label label="Course code (for retakes and past questions)">
          <Input
            value={draft.code ?? ''}
            onChange={(e) => set({ code: e.target.value.replace(/\s+/g, '').toUpperCase().slice(0, 8) || undefined })}
            placeholder="e.g. DANT221"
            className="font-mono uppercase"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
          />
        </Label>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Credits</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Fewer credits"
              onClick={() => set({ credits: Math.max(0.5, draft.credits - 1) })}
              className="flex size-11 cursor-pointer items-center justify-center rounded-xl bg-brand-50 text-brand-700 active:scale-90"
            >
              <Minus size={16} />
            </button>
            <span className="w-10 text-center font-display text-3xl tabular-nums">{draft.credits}</span>
            <button
              type="button"
              aria-label="More credits"
              onClick={() => set({ credits: Math.min(12, draft.credits + 1) })}
              className="flex size-11 cursor-pointer items-center justify-center rounded-xl bg-brand-50 text-brand-700 active:scale-90"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">How is it graded here?</p>
          <Tabs<CourseMode>
            value={draft.mode}
            onChange={(mode) => set({ mode })}
            options={[
              { value: 'marks', label: 'My marks' },
              { value: 'percent', label: 'Final %' },
              { value: 'letter', label: 'Letter' },
            ]}
            className="w-full [&>button]:flex-1"
          />
          <p className="mt-2 text-xs text-muted">
            {draft.mode === 'marks'
              ? 'Add each quiz and exam; the grade is worked out for you.'
              : 'Already have the final result? Enter it directly.'}
          </p>
          {draft.mode === 'percent' && (
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              value={draft.percent ?? ''}
              onChange={(e) => set({ percent: Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber })}
              placeholder="Final %, e.g. 87"
              className="mt-3"
              aria-label="Final percentage"
            />
          )}
          {draft.mode === 'letter' && (
            <Select value={draft.letter ?? ''} onChange={(e) => set({ letter: e.target.value || undefined })} className="mt-3" aria-label="Letter grade">
              <option value="">Choose the letter</option>
              {gradeScale.map((b) => (
                <option key={b.letter}>{b.letter}</option>
              ))}
            </Select>
          )}
        </div>

        <div className="flex gap-2 pt-2">
          <Button
            variant="secondary"
            icon={<Trash2 size={16} />}
            onClick={() => {
              onDelete()
              onClose()
            }}
          >
            Delete course
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              onSave({ ...draft, name: draft.name.trim() || course.name })
              onClose()
            }}
          >
            Save
          </Button>
        </div>
      </div>
    </Modal>
  )
}
