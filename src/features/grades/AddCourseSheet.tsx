import { useEffect, useState, type FormEvent } from 'react'
import { motion } from 'motion/react'
import { Check, Plus } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { studyPlan } from '../../data/curriculum'
import type { Course, Semester } from '../../lib/gpa'
import { uid } from '../../lib/id'

/** Add a course: one tap from this semester's study plan, or type your own. */
export function AddCourseSheet({ open, onClose, semester, onAdd }: { open: boolean; onClose: () => void; semester: Semester; onAdd: (c: Course) => void }) {
  const [name, setName] = useState('')
  const [credits, setCredits] = useState('3')
  useEffect(() => {
    if (open) {
      setName('')
      setCredits('3')
    }
  }, [open])

  const plan = studyPlan.find((p) => p.number === semester.number)
  const have = new Set(semester.courses.map((c) => c.code ?? c.name))
  const suggestions = (plan?.courses ?? []).filter((c) => c.code && !have.has(c.code))
  const added = (plan?.courses ?? []).filter((c) => c.code && have.has(c.code))

  const custom = (e: FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    onAdd({ id: uid(), name: n, credits: Number(credits) > 0 ? Number(credits) : 3, mode: 'marks', assessments: [] })
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Add a course">
      {suggestions.length > 0 && (
        <>
          <p className="mb-3 text-sm text-muted">From your study plan, semester {plan!.number}:</p>
          <ul className="space-y-2">
            {suggestions.map((c, i) => (
              <motion.li key={c.code} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <button
                  onClick={() => onAdd({ id: uid(), code: c.code, name: c.title, credits: c.credits, mode: 'marks', assessments: [] })}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-brand-300"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Plus size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-snug font-semibold">{c.title}</span>
                    <span className="font-mono text-[11px] text-muted">{c.code}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-muted">{c.credits} cr</span>
                </button>
              </motion.li>
            ))}
          </ul>
        </>
      )}
      {added.length > 0 && suggestions.length === 0 && (
        <p className="mb-2 flex items-center gap-2 text-sm text-muted">
          <Check size={16} /> All of this semester’s study-plan courses are added.
        </p>
      )}

      <form onSubmit={custom} className="mt-6 border-t border-line pt-5">
        <p className="mb-3 text-sm font-semibold">{suggestions.length ? 'Or type another course' : 'Course name'}</p>
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. First Aid (elective)" aria-label="Course name" />
          <Input
            value={credits}
            onChange={(e) => setCredits(e.target.value)}
            inputMode="decimal"
            className="w-20 text-center"
            aria-label="Credits"
          />
        </div>
        <p className="mt-1.5 text-right text-[11px] text-muted">credits</p>
        <Button type="submit" className="mt-3 w-full" disabled={!name.trim()} icon={<Plus size={16} />}>
          Add course
        </Button>
      </form>
    </Modal>
  )
}
