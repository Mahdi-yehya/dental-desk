import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, MessageCircle, Trash2 } from 'lucide-react'
import { Tabs } from '../../components/ui/Tabs'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { courseTabs, type CourseTab } from '../../data/course'
import { bandForCourse, coursePercent, formatMark, formatPercent, isWeighted, weightedTotals, type Course } from '../../lib/gpa'
import { countFiles, removeCourseFiles } from '../../lib/files'
import { showToast, undoable } from '../../lib/toast'
import { useSemesters } from '../grades/store'
import { MarkSheet } from '../grades/MarkSheet'
import { CourseSettingsSheet } from '../grades/CourseSettingsSheet'
import { removeMark } from '../grades/ops'
import { courseDataKeys, dropCourseData, findCourse, removeCourseIn, updateCourseIn } from './store'
import { CourseMarks } from './CourseMarks'
import { NotesTab } from './NotesTab'
import { RequirementsTab } from './RequirementsTab'
import { cleanCode, isCode } from '../chat/courses'

const isTab = (v: string | null): v is CourseTab => courseTabs.some((t) => t.value === v)

/** One course: its marks, notes and files, and preclinic requirements. */
export function CoursePage() {
  const { courseId } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [semesters, setSemesters] = useSemesters()
  const [markFor, setMarkFor] = useState<{ markId?: string }>()
  const [settings, setSettings] = useState(false)
  const [confirmFiles, setConfirmFiles] = useState(0)

  const found = findCourse(semesters, courseId)
  if (!found) return <Navigate to="/grades" replace />
  const { course, semester } = found
  const tab: CourseTab = isTab(params.get('tab')) ? (params.get('tab') as CourseTab) : 'marks'

  const pct = coursePercent(course)
  const band = bandForCourse(course)
  const update = (next: Course) => setSemesters((all) => updateCourseIn(all, next))
  const editingMark = course.assessments?.find((a) => a.id === markFor?.markId)

  const deleteCourse = (withFiles: boolean) => {
    const label = course.name || 'course'
    navigate('/grades', { replace: true })
    if (withFiles) removeCourseFiles([course.id])
    undoable(withFiles ? `Removed ${label} and its files` : `Removed ${label}`, ['semesters', ...courseDataKeys([course.id])], () => {
      setSemesters((all) => removeCourseIn(all, course.id))
      dropCourseData([course.id])
    })
  }

  const askDelete = async () => {
    const n = await countFiles([course.id]).catch(() => 0)
    if (n > 0) setConfirmFiles(n)
    else deleteCourse(false)
  }

  return (
    <>
      <Link to="/grades" className="group mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" /> Grades
      </Link>

      <header className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="min-w-0">
          <p className="mb-2 text-xs font-bold tracking-[0.16em] text-muted uppercase">
            {course.code && <span className="mr-2 font-mono tracking-normal">{course.code}</span>}
            {semester.name}
          </p>
          <h1 className="font-display text-3xl leading-tight tracking-tight sm:text-5xl">{course.name || 'Untitled course'}</h1>
          <p className="mt-2 text-sm text-muted">
            {formatMark(course.credits)} credits
            {course.mode === 'marks' && isWeighted(course) && ` · ${formatMark(weightedTotals(course).weight)}% counted`}
          </p>
          {course.code && isCode(course.code) && (
            <Link to={`/chat/${cleanCode(course.code)}`} className="group mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 transition-colors hover:text-ink">
              <MessageCircle size={15} className="transition-transform group-hover:-rotate-12" /> Course chat
            </Link>
          )}
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.05 }} className="shrink-0 text-right">
          <p className="font-display text-5xl leading-none tabular-nums sm:text-6xl">{pct !== undefined ? `${formatPercent(pct)}%` : band ? band.letter : '—'}</p>
          {band && (
            <span
              className={cn(
                'mt-2 inline-block rounded-md px-2 py-0.5 text-xs font-bold',
                band.mustRepeat ? 'bg-ink text-paper' : band.points >= 3.67 ? 'bg-brand-500 text-on-brand' : 'bg-brand-100 text-brand-800',
              )}
            >
              {band.mustRepeat ? `${band.letter} · must be repeated` : band.letter}
            </span>
          )}
        </motion.div>
      </header>

      <Tabs<CourseTab>
        value={tab}
        onChange={(t) => setParams(t === 'marks' ? {} : { tab: t }, { replace: true })}
        options={courseTabs.map((t) => ({ value: t.value, label: t.label }))}
        className="mb-6 flex w-full sm:inline-flex sm:w-auto [&>button]:flex-1 [&>button]:px-2 [&>button]:whitespace-nowrap sm:[&>button]:px-4"
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {tab === 'marks' && (
            <CourseMarks course={course} onAddMark={() => setMarkFor({})} onEditMark={(m) => setMarkFor({ markId: m.id })} onSettings={() => setSettings(true)} />
          )}
          {tab === 'notes' && <NotesTab courseId={course.id} />}
          {tab === 'requirements' && <RequirementsTab courseId={course.id} />}
        </motion.div>
      </AnimatePresence>

      <MarkSheet
        open={!!markFor}
        onClose={() => setMarkFor(undefined)}
        course={course}
        mark={editingMark}
        onSave={(next) => {
          update(next)
          if (!editingMark) showToast(`Saved to ${next.name}`)
        }}
        onDelete={(m) => undoable(`Removed ${m.name}`, ['semesters'], () => update(removeMark(course, m.id)))}
      />
      <CourseSettingsSheet open={settings} onClose={() => setSettings(false)} course={course} onSave={update} onDelete={askDelete} />

      <Modal open={confirmFiles > 0} onClose={() => setConfirmFiles(0)} title="Delete course?">
        <p className="text-sm text-muted">
          This also deletes its {confirmFiles} file{confirmFiles === 1 ? '' : 's'} from your account. Files can’t be brought back.
        </p>
        <div className="mt-6 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmFiles(0)}>
            Keep it
          </Button>
          <Button
            className="flex-1"
            icon={<Trash2 size={15} />}
            onClick={() => {
              setConfirmFiles(0)
              deleteCourse(true)
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </>
  )
}
