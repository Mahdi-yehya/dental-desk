import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Layers, ShieldCheck, X } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Label, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../components/ui/cn'
import { classText } from '../../data/classShare'
import { showToast } from '../../lib/toast'
import { listPending, review, type SharedDeck, type SharedQuestion } from './api'
import { refreshPending, useAdmin } from './admin'
import { ClassGate } from './ClassGate'
import { useSync } from '../../lib/sync'
import { QuestionCard } from './PastQuestionsTab'

type Item = { kind: 'deck'; deck: SharedDeck } | { kind: 'question'; question: SharedQuestion }
const ease = [0.22, 1, 0.36, 1] as const

/** The admin's queue: every shared deck and past question waits here until approved. */
export function ReviewPage() {
  const { admin, checked } = useAdmin()
  const { userId } = useSync()
  if (!userId) return <Navigate to="/today" replace />
  // the admin check is still running for this account
  if (!checked) return null
  if (!admin) return <EmptyState icon={<ShieldCheck size={22} />} title="Only for the admin" hint="This page is for approving what students share." />
  return (
    <>
      <PageHeader eyebrow="Review" title={classText.review.title} />
      <ClassGate>
        <Queue />
      </ClassGate>
    </>
  )
}

function Queue() {
  const [items, setItems] = useState<Item[]>()
  const [failed, setFailed] = useState(false)
  const [rejecting, setRejecting] = useState<Item>()
  const [note, setNote] = useState('')

  const load = () => {
    setFailed(false)
    listPending()
      .then(({ decks, questions }) =>
        setItems([...decks.map((deck) => ({ kind: 'deck' as const, deck })), ...questions.map((question) => ({ kind: 'question' as const, question }))]),
      )
      .catch(() => setFailed(true))
  }
  useEffect(load, [])

  const idOf = (it: Item) => (it.kind === 'deck' ? it.deck.id : it.question.id)
  const decide = async (it: Item, status: 'approved' | 'rejected', why?: string) => {
    try {
      await review(it.kind === 'deck' ? 'shared_decks' : 'shared_questions', idOf(it), status, why)
      setItems((all) => all?.filter((x) => idOf(x) !== idOf(it)))
      refreshPending()
      showToast(status === 'approved' ? 'Approved. The class can see it now.' : 'Rejected')
    } catch {
      showToast(classText.failed)
    }
  }

  if (failed)
    return (
      <EmptyState
        icon={<ShieldCheck size={22} />}
        title="Couldn’t load"
        hint={classText.failed}
        action={
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        }
      />
    )
  if (!items) return <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-brand-50" />)}</div>
  if (!items.length) return <EmptyState icon={<Check size={22} />} title="All caught up" hint={classText.review.empty} />

  return (
    <div className="mx-auto max-w-2xl">
      <ul className="space-y-4">
        <AnimatePresence initial={false}>
          {items.map((it) => (
            <motion.li key={idOf(it)} layout exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}>
              <div className="rounded-3xl border border-line bg-paper/50 p-2">
                {it.kind === 'deck' ? (
                  <DeckReview deck={it.deck} />
                ) : (
                  <ol>
                    <QuestionCard q={it.question} n={1} />
                  </ol>
                )}
                <div className="flex flex-wrap items-center gap-2 px-3 pt-3 pb-2">
                  <p className="min-w-0 flex-1 text-xs text-muted">
                    <span className="font-mono font-semibold">{it.kind === 'deck' ? it.deck.course_code : it.question.course_code}</span> · by{' '}
                    {(it.kind === 'deck' ? it.deck.author_name : it.question.author_name) ?? 'A classmate (anonymous)'}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<X size={14} />}
                    onClick={() => {
                      setNote('')
                      setRejecting(it)
                    }}
                  >
                    {classText.review.reject}
                  </Button>
                  <Button size="sm" icon={<Check size={14} />} onClick={() => decide(it, 'approved')}>
                    {classText.review.approve}
                  </Button>
                </div>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <Modal open={!!rejecting} onClose={() => setRejecting(undefined)} title="Reject this?">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            const it = rejecting
            setRejecting(undefined)
            if (it) decide(it, 'rejected', note)
          }}
        >
          <p className="text-sm text-muted">The student sees it wasn’t approved, with your note. They can fix it and send it again.</p>
          <Label label={classText.review.noteLabel}>
            <Textarea autoFocus value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder="e.g. Card 4 has the wrong root count" />
          </Label>
          <Button type="submit" className="w-full" icon={<X size={16} />}>
            Reject
          </Button>
        </form>
      </Modal>
    </div>
  )
}

function DeckReview({ deck }: { deck: SharedDeck }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <Layers size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl leading-tight">{deck.title}</p>
          <p className="text-xs text-muted">
            {deck.course_name} · {deck.card_count} cards
          </p>
        </div>
      </div>
      <ul className="mt-4 space-y-2">
        {(open ? deck.cards : deck.cards.slice(0, 3)).map((c) => (
          <li key={c.id} className="grid gap-1 rounded-2xl border border-line px-4 py-3 sm:grid-cols-2 sm:gap-6">
            <p className="text-sm font-semibold whitespace-pre-line">{c.front}</p>
            <p className="text-sm whitespace-pre-line text-muted">{c.back}</p>
          </li>
        ))}
      </ul>
      {deck.cards.length > 3 && (
        <button onClick={() => setOpen((o) => !o)} className="mt-3 flex cursor-pointer items-center gap-1 text-sm font-semibold text-brand-700 hover:text-ink">
          {open ? 'Show less' : `Show all ${deck.cards.length} cards`}
          <ChevronDown size={16} className={cn('transition-transform duration-300', open && 'rotate-180')} style={{ transitionTimingFunction: `cubic-bezier(${ease.join(',')})` }} />
        </button>
      )}
    </div>
  )
}
