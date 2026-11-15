import type { KeyboardEvent } from 'react'
import { motion } from 'motion/react'
import { ChevronRight, ClipboardCheck, NotebookPen, Plus } from 'lucide-react'
import { cn } from '../../components/ui/cn'
import { useNotes, useRequirements } from '../course/store'
import { progress } from '../course/requirements'
import { bandForCourse, coursePercent, formatMark, formatPercent, isWeighted, nextBand, weightedTotals, type Course } from '../../lib/gpa'

/** A course at a glance: grade, how much is counted, and a one-tap Add mark. */
export function CourseCard({ course, onOpen, onAddMark }: { course: Course; onOpen: () => void; onAddMark: () => void }) {
  const marks = course.assessments ?? []
  const pct = coursePercent(course)
  const band = bandForCourse(course)
  const next = pct !== undefined ? nextBand(pct) : undefined
  const byMarks = course.mode === 'marks'
  const [notes] = useNotes(course.id)
  const [reqs] = useRequirements(course.id)
  const req = progress(reqs)

  const detail = !byMarks
    ? 'Final grade entered'
    : marks.length === 0
      ? 'No marks yet'
      : `${marks.length} mark${marks.length === 1 ? '' : 's'}${isWeighted(course) ? ` · ${formatMark(weightedTotals(course).weight)}% counted` : ''}`

  const onKey = (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())

  return (
    <motion.div
      layout
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={onKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="group flex cursor-pointer flex-col rounded-3xl border border-line bg-surface p-4 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {course.code && <p className="font-mono text-[11px] font-semibold text-muted">{course.code}</p>}
          <p className="leading-snug font-semibold">{course.name || 'Untitled course'}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-3xl leading-none tabular-nums">{pct !== undefined ? `${formatPercent(pct)}%` : band ? band.letter : '—'}</p>
          {band && pct !== undefined && (
            <span
              className={cn(
                'mt-1 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-bold',
                band.mustRepeat ? 'bg-ink text-paper' : band.points >= 3.67 ? 'bg-brand-500 text-on-brand' : 'bg-brand-100 text-brand-800',
              )}
            >
              {band.mustRepeat ? `${band.letter} · repeat` : band.letter}
            </span>
          )}
        </div>
      </div>

      {next && byMarks && marks.length > 0 && (
        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-muted">
          <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-brand-100">
            <motion.span
              className="absolute inset-y-0 left-0 rounded-full bg-brand-500"
              initial={false}
              animate={{ width: `${next.progress * 100}%` }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            />
          </span>
          {formatPercent(next.gap)}% to {next.band.letter}
        </div>
      )}

      {(notes.length > 0 || reqs.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-muted">
          {notes.length > 0 && (
            <span className="flex items-center gap-1">
              <NotebookPen size={12} /> {notes.length} note{notes.length === 1 ? '' : 's'}
            </span>
          )}
          {reqs.length > 0 && (
            <span className="flex items-center gap-1">
              <ClipboardCheck size={12} /> {req.done}/{req.target} requirements
            </span>
          )}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1 text-xs text-muted">
          <span className="truncate">{detail}</span>
          <ChevronRight size={14} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
        </span>
        {byMarks && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onAddMark()
            }}
            className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-sm font-semibold text-on-brand transition-all hover:bg-brand-600 active:scale-95"
          >
            <Plus size={15} /> Add mark
          </button>
        )}
      </div>
    </motion.div>
  )
}
