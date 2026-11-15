import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Calculator, Plus, Settings2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { cn } from '../../components/ui/cn'
import { coursePercent, formatMark, formatPercent, hasFinal, nextBand, type Assessment, type Course } from '../../lib/gpa'
import { NeedCalculator } from '../grades/NeedCalculator'

interface Props {
  course: Course
  onAddMark: () => void
  onEditMark: (mark: Assessment) => void
  onSettings: () => void
}

/** The course's marks: add one, tap one to change it, and what's needed on the final. */
export function CourseMarks({ course, onAddMark, onEditMark, onSettings }: Props) {
  const [showNeed, setShowNeed] = useState(false)
  const marks = course.assessments ?? []
  const pct = coursePercent(course)
  const next = pct !== undefined ? nextBand(pct) : undefined
  const byMarks = course.mode === 'marks'

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {byMarks ? (
        <>
          {next && marks.length > 0 && (
            <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
              {formatPercent(next.gap)}% more to reach {next.band.letter}
            </p>
          )}
          <Button size="lg" className="w-full" icon={<Plus size={18} />} onClick={onAddMark}>
            Add a mark
          </Button>

          {marks.length > 0 ? (
            <Card className="p-0 sm:p-0">
              <ul className="divide-y divide-line">
                {marks.map((a) => (
                  <li key={a.id}>
                    <button
                      onClick={() => onEditMark(a)}
                      className="flex w-full cursor-pointer items-center gap-3 px-5 py-4 text-left transition-colors first:rounded-t-3xl hover:bg-brand-50"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold">{a.name}</span>
                      <span className="font-semibold tabular-nums">
                        {formatMark(a.score)}
                        <span className="text-muted">/{formatMark(a.max)}</span>
                      </span>
                      <span className={cn('w-12 text-right text-xs font-bold tabular-nums', a.weight ? 'text-muted' : 'text-brand-400')}>
                        {a.weight ? `${formatMark(a.weight)}%` : 'no %'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="border-t border-line px-5 py-2.5 text-center text-xs text-muted">Tap a mark to change or delete it.</p>
            </Card>
          ) : (
            <p className="py-6 text-center text-sm text-muted">No marks yet. Add your first quiz or exam.</p>
          )}

          {marks.length > 0 && !hasFinal(course) && (
            <div>
              <button
                onClick={() => setShowNeed((v) => !v)}
                aria-expanded={showNeed}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border bg-surface px-4 py-3.5 text-sm font-semibold transition-colors',
                  showNeed ? 'border-brand-300 bg-brand-50' : 'border-line hover:border-brand-300',
                )}
              >
                <Calculator size={16} /> What do I need on the final?
              </button>
              <AnimatePresence>{showNeed && <NeedCalculator course={course} />}</AnimatePresence>
            </div>
          )}
        </>
      ) : (
        <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm">
          The final grade for this course is entered directly. To track quizzes and exams instead, switch it to marks in course settings.
        </p>
      )}

      <button onClick={onSettings} className="flex w-full cursor-pointer items-center justify-center gap-1.5 py-2 text-sm font-semibold text-muted hover:text-ink">
        <Settings2 size={15} /> Course settings
      </button>
    </div>
  )
}
