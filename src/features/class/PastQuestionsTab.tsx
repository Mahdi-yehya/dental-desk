import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Clock, FileQuestion, Pencil, Plus, Settings2, Trash2, X } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../components/ui/cn'
import { classText } from '../../data/classShare'
import type { Course } from '../../lib/gpa'
import { showToast } from '../../lib/toast'
import { deleteQuestion, listQuestions, type SharedQuestion } from './api'
import { useAdmin } from './admin'
import { ClassGate, useClassReady } from './ClassGate'
import { cleanCode, isCode } from './courses'
import { QuestionSheet } from './QuestionSheet'

const LETTERS = 'ABCDE'
const ease = [0.22, 1, 0.36, 1] as const

/** A course's past questions, shared by everyone taking it. Practise them right here. */
export function PastQuestionsTab({ course, onSettings }: { course: Course; onSettings: () => void }) {
  const code = course.code ? cleanCode(course.code) : ''
  if (!isCode(code))
    return (
      <EmptyState
        icon={<FileQuestion size={22} />}
        title={classText.questions.title}
        hint={classText.questions.noCode}
        action={
          <Button variant="secondary" icon={<Settings2 size={16} />} onClick={onSettings}>
            Course settings
          </Button>
        }
      />
    )
  return (
    <ClassGate>
      <Questions code={code} courseName={course.name || code} />
    </ClassGate>
  )
}

function Questions({ code, courseName }: { code: string; courseName: string }) {
  const { userId } = useClassReady()
  const { admin } = useAdmin()
  const [items, setItems] = useState<SharedQuestion[]>()
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState<SharedQuestion | 'new'>()
  const [removing, setRemoving] = useState<SharedQuestion>()

  const load = () => {
    setFailed(false)
    listQuestions(code)
      .then(setItems)
      .catch(() => setFailed(true))
  }
  useEffect(load, [code])

  // the class sees approved ones; your own show with their status
  const shown = (items ?? []).filter((q) => q.status === 'approved' || q.owner_id === userId)

  const remove = async () => {
    const q = removing
    setRemoving(undefined)
    if (!q) return
    try {
      await deleteQuestion(q.id)
      setItems((all) => all?.filter((x) => x.id !== q.id))
      showToast('Question deleted')
    } catch {
      showToast(classText.failed)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {shown.length ? `${shown.length} question${shown.length === 1 ? '' : 's'} from your class` : ' '}
        </p>
        <Button icon={<Plus size={16} />} onClick={() => setEditing('new')}>
          {classText.questions.add}
        </Button>
      </div>

      {failed ? (
        <EmptyState
          icon={<FileQuestion size={22} />}
          title="Couldn’t load"
          hint={classText.failed}
          action={
            <Button variant="secondary" onClick={load}>
              Try again
            </Button>
          }
        />
      ) : !items ? (
        <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-36 animate-pulse rounded-3xl bg-brand-50" />)}</div>
      ) : shown.length === 0 ? (
        <EmptyState icon={<FileQuestion size={22} />} title="Nothing yet" hint={classText.questions.empty} />
      ) : (
        <ol className="space-y-3">
          {shown.map((q, i) => (
            <QuestionCard
              key={q.id}
              q={q}
              n={i + 1}
              mine={q.owner_id === userId}
              canRemove={q.owner_id === userId || admin}
              onEdit={() => setEditing(q)}
              onRemove={() => setRemoving(q)}
            />
          ))}
        </ol>
      )}

      <QuestionSheet
        open={!!editing}
        onClose={() => setEditing(undefined)}
        code={code}
        courseName={courseName}
        question={editing === 'new' ? undefined : editing}
        onSaved={load}
      />
      <Modal open={!!removing} onClose={() => setRemoving(undefined)} title="Delete this question?">
        <p className="text-sm text-muted">It’s removed for everyone in the class.</p>
        <div className="mt-6 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setRemoving(undefined)}>
            Keep it
          </Button>
          <Button className="flex-1" icon={<Trash2 size={15} />} onClick={remove}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  )
}

/** One question. Multiple choice: tap an option to check it. Written: reveal the answer. */
export function QuestionCard({
  q,
  n,
  mine,
  canRemove,
  onEdit,
  onRemove,
}: {
  q: SharedQuestion
  n: number
  mine?: boolean
  canRemove?: boolean
  onEdit?: () => void
  onRemove?: () => void
}) {
  const [picked, setPicked] = useState<number>()
  const [open, setOpen] = useState(false)
  const answered = picked !== undefined
  const isMcq = !!q.options?.length

  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease, delay: Math.min(n, 8) * 0.03 }}
      className="group rounded-3xl border border-line bg-surface p-5 shadow-soft transition-colors hover:border-brand-200 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 font-display text-lg text-brand-400 tabular-nums">{n}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold whitespace-pre-line">{q.question}</p>
          <p className="mt-1 text-xs text-muted">
            by {mine ? 'you' : (q.author_name ?? 'A classmate')}
            {mine && q.status !== 'approved' && (
              <span className="ml-2 inline-flex items-center gap-1 font-semibold text-brand-700">
                <Clock size={12} />
                {q.status === 'pending' ? classText.share.pending : `${classText.share.rejected}${q.review_note ? `: “${q.review_note}”` : ''}`}
              </span>
            )}
          </p>
        </div>
        {(mine || canRemove) && (
          <div className="flex shrink-0 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
            {mine && onEdit && (
              <IconButton label="Edit question" onClick={onEdit} className="size-8">
                <Pencil size={14} />
              </IconButton>
            )}
            {canRemove && onRemove && (
              <IconButton label="Delete question" onClick={onRemove} className="size-8">
                <Trash2 size={14} />
              </IconButton>
            )}
          </div>
        )}
      </div>

      {isMcq && (
        <div className="mt-4 grid gap-2">
          {q.options!.map((opt, i) => {
            const right = i === q.correct
            const state = !answered ? 'idle' : right ? 'right' : i === picked ? 'wrong' : 'other'
            return (
              <motion.button
                key={i}
                type="button"
                whileTap={answered ? undefined : { scale: 0.98 }}
                onClick={() => !answered && setPicked(i)}
                disabled={answered}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition-all duration-200',
                  state === 'idle' && 'cursor-pointer border-line hover:border-brand-300 hover:bg-brand-50',
                  state === 'right' && 'border-brand-500 bg-brand-500 text-on-brand',
                  state === 'wrong' && 'border-ink/40 bg-brand-50 line-through decoration-ink/40',
                  state === 'other' && 'border-line opacity-50',
                )}
              >
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                    state === 'right' ? 'bg-on-brand/20' : 'bg-brand-50 text-brand-700',
                  )}
                >
                  {state === 'right' ? <Check size={14} /> : state === 'wrong' ? <X size={14} /> : LETTERS[i]}
                </span>
                <span className="min-w-0 flex-1">{opt}</span>
              </motion.button>
            )
          })}
        </div>
      )}

      {isMcq ? (
        <AnimatePresence>
          {answered && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">{picked === q.correct ? 'Correct.' : `The answer is ${LETTERS[q.correct ?? 0]}.`}</p>
                <button onClick={() => setPicked(undefined)} className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">
                  Try again
                </button>
              </div>
              {q.answer && <p className="mt-2 rounded-2xl bg-brand-50 px-4 py-3 text-sm whitespace-pre-line">{q.answer}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <>
          <button onClick={() => setOpen((o) => !o)} className="mt-4 flex cursor-pointer items-center gap-1 text-sm font-semibold text-brand-700 hover:text-ink">
            {open ? classText.questions.hideAnswer : classText.questions.showAnswer}
            <ChevronDown size={16} className={cn('transition-transform duration-300', open && 'rotate-180')} />
          </button>
          <AnimatePresence>
            {open && (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease }}
                className="overflow-hidden"
              >
                <span className={cn('mt-2 block rounded-2xl bg-brand-50 px-4 py-3 text-sm whitespace-pre-line', !q.answer && 'text-muted')}>
                  {q.answer || classText.questions.noAnswer}
                </span>
              </motion.p>
            )}
          </AnimatePresence>
        </>
      )}
    </motion.li>
  )
}
