import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'motion/react'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { formatGpa, gradedCredits, sgpa, type Course, type Semester } from '../../lib/gpa'
import { showToast, undoable } from '../../lib/toast'
import { CourseCard } from './CourseCard'
import { Modal } from '../../components/ui/Modal'
import { MarkSheet } from './MarkSheet'
import { AddCourseSheet } from './AddCourseSheet'
import { nextMarksCourse, removeMark } from './ops'
import { countFiles, removeCourseFiles } from '../../lib/files'
import { courseDataKeys, dropCourseData } from '../course/store'

interface Props {
  semester: Semester
  onChange: (s: Semester) => void
  onDelete: () => void
}

/** A semester: its SGPA and a card per course. Tap a course for its own page. */
export function SemesterCard({ semester, onChange, onDelete }: Props) {
  const navigate = useNavigate()
  const [markFor, setMarkFor] = useState<string>()
  // the kind carried over by "Next" (Quiz 1 here → Quiz in the next course)
  const [markKind, setMarkKind] = useState<string>()
  const [adding, setAdding] = useState(false)
  const [confirmFiles, setConfirmFiles] = useState(0)
  const [renaming, setRenaming] = useState(false)

  const value = sgpa(semester)
  const find = (id?: string) => semester.courses.find((c) => c.id === id)
  const updateCourse = (next: Course) => onChange({ ...semester, courses: semester.courses.map((c) => (c.id === next.id ? next : c)) })

  const markCourse = find(markFor)
  const nextCourse = nextMarksCourse(semester.courses, markFor)
  const ids = semester.courses.map((c) => c.id)

  const remove = (withFiles: boolean) => {
    if (withFiles) removeCourseFiles(ids)
    undoable(withFiles ? `Deleted ${semester.name} and its files` : `Deleted ${semester.name}`, ['semesters', ...courseDataKeys(ids)], () => {
      onDelete()
      dropCourseData(ids)
    })
  }
  const askRemove = async () => {
    const n = await countFiles(ids).catch(() => 0)
    if (n > 0) setConfirmFiles(n)
    else remove(false)
  }

  return (
    <Card>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                setRenaming(false)
              }}
              className="flex items-center gap-2"
            >
              <input
                value={semester.name}
                onChange={(e) => onChange({ ...semester, name: e.target.value })}
                className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2 py-1 font-display text-2xl focus:border-brand-400 focus:outline-none"
                aria-label="Semester name"
                autoFocus
              />
              <IconButton label="Done" type="submit">
                <Check size={16} />
              </IconButton>
            </form>
          ) : (
            <button onClick={() => setRenaming(true)} className="group flex cursor-pointer items-center gap-2 text-left" aria-label="Rename semester">
              <h2 className="font-display text-2xl leading-tight">{semester.name}</h2>
              <Pencil size={14} className="text-muted opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
          )}
          <p className="mt-1 text-xs text-muted">
            {semester.courses.length} course{semester.courses.length === 1 ? '' : 's'} · {gradedCredits(semester.courses)} credits graded
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-4xl leading-none tabular-nums">{formatGpa(value)}</p>
          <p className="mt-1 text-[11px] font-bold tracking-wider text-muted uppercase">SGPA</p>
        </div>
      </div>

      {semester.courses.length === 0 ? (
        <button
          onClick={() => setAdding(true)}
          className="w-full cursor-pointer rounded-3xl border border-dashed border-brand-300 py-10 text-center transition-colors hover:bg-brand-50"
        >
          <Plus size={20} className="mx-auto text-brand-500" />
          <p className="mt-2 font-semibold">Add your first course</p>
        </button>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {semester.courses.map((c) => (
              <CourseCard
                key={c.id}
                course={c}
                onOpen={() => navigate(`/grades/${c.id}`)}
                onAddMark={() => {
                  setMarkKind(undefined)
                  setMarkFor(c.id)
                }}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
          Add course
        </Button>
        <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={askRemove}>
          Delete semester
        </Button>
      </div>

      {markCourse && (
        <MarkSheet
          open={!!markFor}
          onClose={() => setMarkFor(undefined)}
          course={markCourse}
          initialKind={markKind}
          next={nextCourse}
          onNext={(kind) => {
            setMarkKind(kind)
            setMarkFor(nextCourse?.id)
          }}
          onSave={(saved) => {
            updateCourse(saved)
            // with a next course, the sheet itself says it's saved
            if (!nextCourse) showToast(`Saved to ${saved.name}`)
          }}
          onDelete={(m) => undoable(`Removed ${m.name}`, ['semesters'], () => updateCourse(removeMark(markCourse, m.id)))}
        />
      )}
      <Modal open={confirmFiles > 0} onClose={() => setConfirmFiles(0)} title="Delete semester?">
        <p className="text-sm text-muted">
          Its courses have {confirmFiles} file{confirmFiles === 1 ? '' : 's'} in your account, and they’ll be deleted too. Files can’t be brought back.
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
              remove(true)
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
      <AddCourseSheet
        open={adding}
        onClose={() => setAdding(false)}
        semester={semester}
        onAdd={(c) => {
          onChange({ ...semester, courses: [...semester.courses, c] })
          showToast(`Added ${c.code ?? c.name}`)
        }}
      />
    </Card>
  )
}
