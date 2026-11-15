import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { format } from 'date-fns'
import { CalendarClock, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { EmptyState } from '../../components/ui/EmptyState'
import { cn } from '../../components/ui/cn'
import { daysUntil, fromKey, todayKey } from '../../lib/dates'
import { uid } from '../../lib/id'
import { useExams, type Exam } from './store'
import { ExamForm } from './ExamForm'
import { undoable } from '../../lib/toast'

export function ExamList() {
  const [exams, setExams] = useExams()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Exam | null>(null)
  const [showPast, setShowPast] = useState(false)
  const today = todayKey()
  const upcoming = exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  const past = exams.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-bold tracking-[0.14em] text-muted uppercase">Countdowns</h2>
        <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => setAdding(true)}>
          Exam
        </Button>
      </div>

      {upcoming.length === 0 ? (
        <EmptyState icon={<CalendarClock size={22} />} title="No exams coming up" hint="Add one and the countdown starts." />
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {upcoming.map((e, i) => {
              const d = daysUntil(e.date)
              const first = i === 0
              return (
                <motion.li
                  key={e.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ delay: i * 0.04 }}
                  className={cn(
                    'group flex items-center gap-5 rounded-3xl border p-5 transition-all duration-300 hover:-translate-y-0.5',
                    first ? 'border-brand-500 bg-brand-500 text-on-brand shadow-lift' : 'border-line bg-surface hover:border-brand-200 hover:shadow-soft',
                  )}
                >
                  <div className="w-16 shrink-0 text-center">
                    <p className="font-display text-5xl leading-none tabular-nums">{d}</p>
                    <p className={cn('mt-1 text-[11px] font-semibold', first ? 'text-on-brand/80' : 'text-muted')}>
                      {d === 0 ? 'today' : d === 1 ? 'day' : 'days'}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{e.title}</p>
                    <p className={cn('truncate text-sm', first ? 'text-on-brand/80' : 'text-muted')}>
                      {e.subject} · {format(fromKey(e.date), 'EEE d MMM')}
                    </p>
                  </div>
                  <div className="flex opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    <IconButton label="Edit exam" onClick={() => setEditing(e)} className={first ? 'text-on-brand hover:bg-brand-600 hover:text-on-brand' : ''}>
                      <Pencil size={15} />
                    </IconButton>
                    <IconButton
                      label="Delete exam"
                      onClick={() => undoable(`Deleted ${e.title}`, ['exams'], () => setExams((all) => all.filter((x) => x.id !== e.id)))}
                      className={first ? 'text-on-brand hover:bg-brand-600 hover:text-on-brand' : ''}
                    >
                      <Trash2 size={15} />
                    </IconButton>
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}

      {past.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowPast((s) => !s)} className="flex cursor-pointer items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
            <ChevronDown size={16} className={cn('transition-transform', showPast && 'rotate-180')} />
            Past exams ({past.length})
          </button>
          <AnimatePresence>
            {showPast && (
              <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                {past.map((e) => (
                  <li key={e.id} className="flex items-center justify-between border-b border-line py-3 text-sm text-muted">
                    <span>
                      {e.title} · {e.subject}
                    </span>
                    <span className="flex items-center gap-2">
                      {format(fromKey(e.date), 'd MMM')}
                      <IconButton label="Delete exam" className="size-7" onClick={() => undoable(`Deleted ${e.title}`, ['exams'], () => setExams((all) => all.filter((x) => x.id !== e.id)))}>
                        <Trash2 size={13} />
                      </IconButton>
                    </span>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title="New exam">
        <ExamForm
          onSubmit={(v) => {
            setExams((all) => [...all, { id: uid(), ...v }])
            setAdding(false)
          }}
        />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit exam">
        {editing && (
          <ExamForm
            initial={editing}
            onSubmit={(v) => {
              setExams((all) => all.map((x) => (x.id === editing.id ? { ...x, ...v } : x)))
              setEditing(null)
            }}
          />
        )}
      </Modal>
    </section>
  )
}
