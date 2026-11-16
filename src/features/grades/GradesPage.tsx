import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, GraduationCap, Plus } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ProgressRing } from '../../components/ui/ProgressRing'
import { EmptyState } from '../../components/ui/EmptyState'
import { Reveal } from '../../components/ui/Reveal'
import { cn } from '../../components/ui/cn'
import { gradeScale, MAX_GPA } from '../../data/gradeScale'
import { bandForCourse, cgpa, countedCourses, formatGpa, gradedCredits } from '../../lib/gpa'
import { uid } from '../../lib/id'
import { useSemesters } from './store'
import { SemesterCard } from './SemesterCard'
import { AskBar } from './assistant/AskBar'
import { FirstMarkCard } from './FirstMarkCard'
import { openAssistant } from '../../lib/ui'

export function GradesPage() {
  const [semesters, setSemesters] = useSemesters()
  const [showScale, setShowScale] = useState(false)
  // a retaken course counts once: its latest grade replaces the old one
  const all = countedCourses(semesters)
  const total = cgpa(semesters)
  const repeats = all.filter((c) => bandForCourse(c)?.mustRepeat).length

  const addSemester = () =>
    setSemesters((s) => [...s, { id: uid(), name: `Semester ${s.length + 1}`, courses: [{ id: uid(), name: '', credits: 3, mode: 'marks', assessments: [] }] }])

  return (
    <>
      <PageHeader
        eyebrow="Grades"
        title="SGPA & CGPA"
        action={
          <Button icon={<Plus size={16} />} onClick={addSemester}>
            Semester
          </Button>
        }
      />

      {/* a new student's first step, above everything so it's seen on a phone */}
      <FirstMarkCard className="mb-6" />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:sticky xl:top-8 xl:grid-cols-1">
          <Card className="flex flex-col items-center text-center">
            <ProgressRing value={(total ?? 0) / MAX_GPA} size={180} stroke={10}>
              <span className="font-display text-5xl tabular-nums">{formatGpa(total)}</span>
              <span className="text-xs font-semibold text-muted">CGPA / 4.00</span>
            </ProgressRing>
            <div className="mt-6 grid w-full grid-cols-3 divide-x divide-line text-center">
              <Stat value={semesters.length} label="semesters" />
              <Stat value={gradedCredits(all)} label="credits" />
              <Stat value={repeats} label="to repeat" />
            </div>
          </Card>

          <Card className="p-0 sm:p-0">
            <button onClick={() => setShowScale((s) => !s)} className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-sm font-semibold">
              Grading system
              <ChevronDown size={16} className={cn('text-muted transition-transform', showScale && 'rotate-180')} />
            </button>
            <AnimatePresence>
              {showScale && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <table className="w-full text-sm">
                    <tbody>
                      {gradeScale.map((b) => (
                        <tr key={b.letter} className="border-t border-line">
                          <td className="px-5 py-2 font-bold">{b.letter}</td>
                          <td className="py-2 text-muted tabular-nums">
                            {b.min}–{b.max}
                          </td>
                          <td className="px-5 py-2 text-right font-semibold tabular-nums">{b.points.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="border-t border-line px-5 py-3 text-xs text-muted">
                    F: course must be repeated. Percentages aren’t rounded up, so 89.6% is an A-.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        </div>

        <div className="space-y-4">
          <AskBar onOpen={openAssistant} />
          {semesters.length === 0 ? (
            <EmptyState
              icon={<GraduationCap size={22} />}
              title="No semesters yet"
              hint="Tell the assistant your first mark, or add a semester yourself."
              action={
                <Button icon={<Plus size={16} />} onClick={addSemester}>
                  Add semester
                </Button>
              }
            />
          ) : (
            semesters.map((s, i) => (
              <Reveal key={s.id} delay={i * 0.05}>
                <SemesterCard
                  semester={s}
                  onChange={(next) => setSemesters((all) => all.map((x) => (x.id === s.id ? next : x)))}
                  onDelete={() => setSemesters((all) => all.filter((x) => x.id !== s.id))}
                />
              </Reveal>
            ))
          )}
        </div>
      </div>
    </>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="font-display text-2xl tabular-nums">{value}</p>
      <p className="text-[11px] font-semibold text-muted">{label}</p>
    </div>
  )
}
