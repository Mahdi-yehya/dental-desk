import { useState } from 'react'
import { motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { cn } from '../../components/ui/cn'
import { gradesText } from '../../data/grades'
import { showToast } from '../../lib/toast'
import type { Course, Semester } from '../../lib/gpa'
import { MarkSheet } from './MarkSheet'
import { nextMarksCourse } from './ops'
import { useSemesters } from './store'

const t = gradesText.firstMark

/** True once the student has entered any mark or final grade. */
export const hasAnyMark = (semesters: Semester[]) =>
  semesters.some((s) => s.courses.some((c) => (c.mode === 'marks' ? (c.assessments?.length ?? 0) > 0 : true)))

/** The newest semester that has courses taking marks: where a new student's first mark goes. */
const currentSemester = (semesters: Semester[]) => [...semesters].reverse().find((s) => s.courses.some((c) => c.mode === 'marks'))

/**
 * Shown until the first mark is in: one tap on a course opens the mark sheet for it.
 * Most new students finished setup and stopped here, because nothing said what to do next.
 */
export function FirstMarkCard({ className }: { className?: string }) {
  const [semesters, setSemesters] = useSemesters()
  const [courseId, setCourseId] = useState<string>()
  const [kind, setKind] = useState<string>()
  const semester = currentSemester(semesters)
  const course = semester?.courses.find((c) => c.id === courseId)
  const next = semester ? nextMarksCourse(semester.courses, courseId) : undefined

  // stays while the sheet is open, so "Next: …" keeps working after the first mark
  if (!semester || (hasAnyMark(semesters) && !courseId)) return null

  const save = (saved: Course) => {
    setSemesters((all) => all.map((s) => ({ ...s, courses: s.courses.map((c) => (c.id === saved.id ? saved : c)) })))
    if (!next) showToast(`Saved to ${saved.name}`)
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={cn('rounded-3xl bg-brand-500 p-5 text-on-brand shadow-lift sm:p-7', className)}
    >
      <p className="text-xs font-bold tracking-[0.14em] text-on-brand/70 uppercase">{t.eyebrow}</p>
      <h2 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{t.title}</h2>
      <p className="mt-2 max-w-xl text-sm text-on-brand/80">{t.hint}</p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {semester.courses
          .filter((c) => c.mode === 'marks')
          .map((c, i) => (
            <motion.li key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + Math.min(i * 0.03, 0.3) }}>
              <button
                onClick={() => {
                  setKind(undefined)
                  setCourseId(c.id)
                }}
                className="group flex h-10 max-w-[16rem] cursor-pointer items-center gap-1.5 rounded-xl bg-surface px-3 text-sm font-semibold text-ink transition-all hover:-translate-y-0.5 active:scale-95"
              >
                <Plus size={14} className="shrink-0 text-brand-500 transition-transform group-hover:rotate-90" />
                <span className="truncate">{c.name || c.code || 'Course'}</span>
              </button>
            </motion.li>
          ))}
      </ul>
      {course && (
        <MarkSheet
          open={!!courseId}
          onClose={() => setCourseId(undefined)}
          course={course}
          onSave={save}
          initialKind={kind}
          next={next}
          onNext={(k) => {
            setKind(k)
            setCourseId(next?.id)
          }}
        />
      )}
    </motion.section>
  )
}
