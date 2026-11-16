import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Clock } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../components/ui/cn'
import { adminText } from '../../data/admin'
import { formatDuration } from '../../lib/dates'
import { bandForCourse, cgpa, coursePercent, formatGpa, formatMark, formatPercent, sgpa, type Course } from '../../lib/gpa'
import { ColumnChart } from './ColumnChart'
import { studentDetail, type Student, type StudentDetail } from './api'

const t = adminText.students.detail

/** "1h 20m", "45m", or "under a minute" */
export const timeSpent = (seconds: number) => (seconds < 60 ? (seconds ? 'under a minute' : '0m') : formatDuration(seconds / 60))

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-brand-50 px-4 py-3">
      <p className="text-[11px] font-bold tracking-wider text-muted uppercase">{label}</p>
      <p className="mt-1 font-display text-xl whitespace-nowrap tabular-nums sm:text-2xl">{value}</p>
    </div>
  )
}

function CourseRow({ course }: { course: Course }) {
  const pct = coursePercent(course)
  const band = bandForCourse(course)
  const marks = course.mode === 'marks' ? (course.assessments ?? []) : []
  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {course.code && <p className="font-mono text-[11px] font-semibold text-muted">{course.code}</p>}
          <p className="text-sm font-semibold">{course.name || 'Untitled course'}</p>
          <p className="text-xs text-muted">
            {formatMark(course.credits)} credits
            {course.mode !== 'marks' ? ` · ${t.finalGrade}` : marks.length === 0 ? ` · ${t.noMarks}` : ''}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-xl leading-none tabular-nums">{pct !== undefined ? `${formatPercent(pct)}%` : band ? band.letter : '—'}</p>
          {band && pct !== undefined && <span className="mt-1 inline-block rounded-md bg-brand-100 px-1.5 py-0.5 text-[11px] font-bold text-brand-800">{band.letter}</span>}
        </div>
      </div>
      {marks.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {marks.map((m) => (
            <li key={m.id} className="rounded-lg border border-line bg-paper px-2 py-1 text-[11px] font-semibold">
              {m.name} <span className="tabular-nums">{formatMark(m.score)}/{formatMark(m.max)}</span>
              {m.weight ? <span className="text-muted"> · {formatMark(m.weight)}%</span> : null}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/** One student: time in the app, then every semester with its courses and marks. */
export function StudentDetailSheet({ student, onClose }: { student?: Student; onClose: () => void }) {
  const [detail, setDetail] = useState<StudentDetail>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!student) return
    setDetail(undefined)
    setFailed(false)
    studentDetail(student.id).then(setDetail, () => setFailed(true))
  }, [student])

  const total = detail ? cgpa(detail.semesters) : null

  return (
    <Modal open={!!student} onClose={onClose} title={student?.name ?? student?.email ?? ''} wide>
      {student && (
        <div className="space-y-6">
          <p className="-mt-3 text-xs text-muted">
            {student.email}
            {student.year ? ` · Year ${student.year}` : ''}
          </p>

          {failed ? (
            <p className="rounded-2xl bg-brand-50 px-4 py-6 text-center text-sm text-muted">Couldn’t load this student. Try again.</p>
          ) : !detail ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-brand-50" />)}</div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <section>
                <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-muted uppercase">
                  <Clock size={13} /> {t.time}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <Stat label={t.total} value={timeSpent(detail.seconds_total)} />
                  <Stat label={t.week} value={timeSpent(student.seconds_week)} />
                  <Stat label={t.days} value={String(detail.days_active)} />
                </div>
                <p className="mt-4 mb-1 text-xs text-muted">{t.chart}</p>
                <ColumnChart data={detail.days.map((d) => ({ day: d.day, value: Math.round(d.seconds / 60) }))} unit="min" />
              </section>

              <section>
                <div className="mb-2.5 flex items-baseline justify-between">
                  <h3 className="text-xs font-bold tracking-[0.14em] text-muted uppercase">{t.courses}</h3>
                  {detail.semesters.length > 0 && <p className="text-xs text-muted">CGPA <span className="font-display text-base text-ink">{formatGpa(total)}</span></p>}
                </div>
                {detail.semesters.length === 0 ? (
                  <p className="rounded-2xl bg-brand-50 px-4 py-6 text-center text-sm text-muted">{t.noCourses}</p>
                ) : (
                  <div className="space-y-3">
                    {detail.semesters.map((s) => (
                      <div key={s.id} className="overflow-hidden rounded-2xl border border-line">
                        <div className={cn('flex items-baseline justify-between bg-brand-50 px-4 py-2.5')}>
                          <p className="text-sm font-bold">{s.name}</p>
                          <p className="text-xs text-muted">
                            SGPA <span className="font-display text-base text-ink">{formatGpa(sgpa(s))}</span>
                          </p>
                        </div>
                        <ul className="divide-y divide-line">
                          {s.courses.map((c) => (
                            <CourseRow key={c.id} course={c} />
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </motion.div>
          )}
        </div>
      )}
    </Modal>
  )
}
