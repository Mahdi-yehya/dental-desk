import { useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ClipboardCheck, Plus } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { courseText } from '../../data/course'
import { daysUntil, relativeDays, todayKey } from '../../lib/dates'
import { uid } from '../../lib/id'
import { undoable } from '../../lib/toast'
import { getValue } from '../../lib/storage'
import { doneCount, isComplete, logOne, progress, removeRequirement, requirementsKey, upsertRequirement, type Requirement } from './requirements'
import { useRequirements } from './store'
import { RequirementSheet } from './RequirementSheet'

function Bar({ ratio, className }: { ratio: number; className?: string }) {
  return (
    <span className={cn('relative block h-1.5 overflow-hidden rounded-full bg-brand-100', className)}>
      <motion.span
        className="absolute inset-y-0 left-0 rounded-full bg-brand-500"
        initial={false}
        animate={{ width: `${Math.min(1, ratio) * 100}%` }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      />
    </span>
  )
}

function DueLabel({ r }: { r: Requirement }) {
  if (!r.due || isComplete(r)) return null
  const d = daysUntil(r.due)
  return (
    <span className={cn('text-xs font-semibold', d < 0 ? 'text-ink' : d <= 7 ? 'text-brand-700' : 'text-muted')}>
      {d < 0 ? `Overdue by ${-d} day${d === -1 ? '' : 's'}` : `Due ${relativeDays(d).toLowerCase()}`}
    </span>
  )
}

/** The lab and clinic work a course asks for, ticked off one by one. */
export function RequirementsTab({ courseId }: { courseId: string }) {
  const [reqs, setReqs] = useRequirements(courseId)
  const [editing, setEditing] = useState<Requirement>()
  const [adding, setAdding] = useState(false)
  const total = progress(reqs)
  const key = requirementsKey(courseId)

  const plusOne = (r: Requirement) => {
    // counted from what's saved, so quick double taps still read 1/5, 2/5
    const now = getValue<Requirement[]>(key, []).find((x) => x.id === r.id) ?? r
    undoable(`Logged ${r.name} · ${Math.min(now.done.length + 1, r.target)}/${r.target}`, [key], () =>
      setReqs((all) => all.map((x) => (x.id === r.id ? logOne(x, { id: uid(), date: todayKey() }) : x))),
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {reqs.length > 0 && (
        <Card className="flex items-center gap-5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-[0.14em] text-muted uppercase">Overall</p>
            <p className="mt-1 font-display text-3xl tabular-nums">
              {total.done} <span className="text-muted">of {total.target} done</span>
            </p>
            <Bar ratio={total.ratio} className="mt-3 h-2" />
          </div>
        </Card>
      )}

      {reqs.length === 0 ? (
        <button
          onClick={() => setAdding(true)}
          className="flex w-full cursor-pointer flex-col items-center rounded-3xl border border-dashed border-brand-300 bg-surface px-6 py-12 text-center transition-colors hover:bg-brand-50"
        >
          <ClipboardCheck size={22} className="text-brand-500" />
          <p className="mt-2 font-semibold">Add your first requirement</p>
          <p className="mt-1 max-w-sm text-xs text-muted">{courseText.requirements.empty}</p>
        </button>
      ) : (
        <ul className="space-y-2.5">
          <AnimatePresence initial={false}>
            {reqs.map((r) => {
              const complete = isComplete(r)
              const onKey = (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setEditing(r))
              return (
                <motion.li
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  role="button"
                  tabIndex={0}
                  onClick={() => setEditing(r)}
                  onKeyDown={onKey}
                  className="group flex cursor-pointer items-center gap-4 rounded-3xl border border-line bg-surface p-4 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift sm:p-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className={cn('truncate font-semibold', complete && 'text-muted')}>{r.name}</p>
                      <p className="shrink-0 font-display text-xl tabular-nums">
                        {doneCount(r)}
                        <span className="text-muted">/{r.target}</span>
                      </p>
                    </div>
                    <Bar ratio={r.done.length / r.target} className="mt-2.5" />
                    <div className="mt-2 flex h-4 items-center">
                      {complete ? (
                        <span className="flex items-center gap-1 text-xs font-semibold text-muted">
                          <Check size={13} /> All done
                        </span>
                      ) : (
                        <DueLabel r={r} />
                      )}
                    </div>
                  </div>
                  <AnimatePresence mode="popLayout" initial={false}>
                    {complete ? (
                      <motion.span
                        key="done"
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', damping: 14, stiffness: 300 }}
                        className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-500 text-on-brand"
                      >
                        <Check size={22} />
                      </motion.span>
                    ) : (
                      <motion.button
                        key="plus"
                        whileTap={{ scale: 0.88 }}
                        onClick={(e) => {
                          e.stopPropagation()
                          plusOne(r)
                        }}
                        aria-label={`Log one ${r.name}`}
                        className="flex h-12 shrink-0 cursor-pointer items-center gap-1 rounded-2xl border border-brand-300 bg-brand-50 px-4 font-display text-lg text-brand-800 transition-colors hover:bg-brand-500 hover:text-on-brand"
                      >
                        +1
                      </motion.button>
                    )}
                  </AnimatePresence>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}

      {reqs.length > 0 && (
        <Button variant="secondary" className="w-full" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
          {courseText.requirements.add}
        </Button>
      )}

      <RequirementSheet open={adding} onClose={() => setAdding(false)} onSave={(r) => setReqs((all) => upsertRequirement(all, r))} />
      <RequirementSheet
        open={!!editing}
        onClose={() => setEditing(undefined)}
        requirement={editing}
        onSave={(r) => setReqs((all) => upsertRequirement(all, r))}
        onDelete={(r) => undoable(`Removed ${r.name}`, [key], () => setReqs((all) => removeRequirement(all, r.id)))}
      />
    </div>
  )
}
