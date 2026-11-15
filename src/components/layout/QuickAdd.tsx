import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { CalendarClock, GraduationCap, Layers, ListTodo, Plus } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input, Label, Select, Textarea } from '../ui/Field'
import { cn } from '../ui/cn'
import { openAssistant } from '../../lib/ui'
import { showToast } from '../../lib/toast'
import { uid } from '../../lib/id'
import { ExamForm } from '../../features/exams/ExamForm'
import { useExams } from '../../features/exams/store'
import { useTodos } from '../../features/planner/store'
import { makeCard, useCards, useDecks } from '../../features/flashcards/store'

type Sheet = 'exam' | 'todo' | 'card' | null

const actions = [
  { id: 'mark', label: 'Mark', icon: GraduationCap },
  { id: 'exam', label: 'Exam', icon: CalendarClock },
  { id: 'todo', label: 'To-do', icon: ListTodo },
  { id: 'card', label: 'Flashcard', icon: Layers },
] as const

/** Floating + on every page: add a mark, exam, to-do or flashcard without going anywhere. */
export function QuickAdd() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [sheet, setSheet] = useState<Sheet>(null)
  const [, setExams] = useExams()

  if (pathname.endsWith('/study')) return null

  const pick = (id: (typeof actions)[number]['id']) => {
    setOpen(false)
    if (id === 'mark') openAssistant()
    else setSheet(id)
  }

  return (
    <>
      <div className="fixed right-4 bottom-24 z-40 flex flex-col items-end gap-2 lg:right-8 lg:bottom-8">
        <AnimatePresence>
          {open &&
            actions.map((a, i) => (
              <motion.button
                key={a.id}
                initial={{ opacity: 0, y: 12, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.9, transition: { duration: 0.12 } }}
                transition={{ delay: (actions.length - 1 - i) * 0.04, type: 'spring', damping: 22, stiffness: 380 }}
                onClick={() => pick(a.id)}
                className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface py-2 pr-2 pl-4 text-sm font-semibold shadow-lift transition-colors hover:border-brand-300"
              >
                {a.label}
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-500 group-hover:text-on-brand">
                  <a.icon size={17} />
                </span>
              </motion.button>
            ))}
        </AnimatePresence>
        <motion.button
          onClick={() => setOpen((o) => !o)}
          whileTap={{ scale: 0.9 }}
          aria-label={open ? 'Close quick add' : 'Quick add'}
          aria-expanded={open}
          className={cn(
            'flex size-14 cursor-pointer items-center justify-center rounded-2xl text-on-brand shadow-lift transition-colors',
            open ? 'bg-ink text-paper' : 'bg-brand-500 hover:bg-brand-600',
          )}
        >
          <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ type: 'spring', damping: 18, stiffness: 300 }}>
            <Plus size={24} />
          </motion.span>
        </motion.button>
      </div>
      {open && <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />}

      <Modal open={sheet === 'exam'} onClose={() => setSheet(null)} title="New exam">
        <ExamForm
          onSubmit={(v) => {
            setExams((all) => [...all, { id: uid(), ...v }])
            setSheet(null)
            showToast(`Added ${v.title}`)
          }}
        />
      </Modal>
      <Modal open={sheet === 'todo'} onClose={() => setSheet(null)} title="New to-do">
        <TodoForm onDone={() => setSheet(null)} />
      </Modal>
      <Modal open={sheet === 'card'} onClose={() => setSheet(null)} title="New flashcard">
        <CardForm onDone={() => setSheet(null)} />
      </Modal>
    </>
  )
}

function TodoForm({ onDone }: { onDone: () => void }) {
  const [, setTodos] = useTodos()
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setTodos((t) => [{ id: uid(), text: text.trim(), due: due || undefined, done: false, createdAt: Date.now() }, ...t])
    onDone()
    showToast('To-do added')
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Label label="What">
        <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Read enamel chapter" />
      </Label>
      <Label label="Due (optional)">
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </Label>
      <Button type="submit" className="w-full" disabled={!text.trim()}>
        Add to-do
      </Button>
    </form>
  )
}

function CardForm({ onDone }: { onDone: () => void }) {
  const [decks, setDecks] = useDecks()
  const [, setCards] = useCards()
  const [deckId, setDeckId] = useState(decks[decks.length - 1]?.id ?? 'new')
  const [deckName, setDeckName] = useState('')
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const isNew = deckId === 'new'
  const valid = front.trim() && back.trim() && (!isNew || deckName.trim())

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    let id = deckId
    if (isNew) {
      id = uid()
      setDecks((d) => [...d, { id, name: deckName.trim(), createdAt: Date.now() }])
    }
    setCards((c) => [...c, makeCard(id, front.trim(), back.trim())])
    onDone()
    showToast('Flashcard added')
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Label label="Deck">
        <Select value={deckId} onChange={(e) => setDeckId(e.target.value)}>
          {decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
          <option value="new">New deck…</option>
        </Select>
      </Label>
      {isNew && (
        <Label label="New deck name">
          <Input value={deckName} onChange={(e) => setDeckName(e.target.value)} placeholder="e.g. Enamel histology" />
        </Label>
      )}
      <Label label="Front">
        <Textarea autoFocus={!isNew} value={front} onChange={(e) => setFront(e.target.value)} placeholder="Question" className="min-h-20" />
      </Label>
      <Label label="Back">
        <Textarea value={back} onChange={(e) => setBack(e.target.value)} placeholder="Answer" className="min-h-20" />
      </Label>
      <Button type="submit" className="w-full" disabled={!valid}>
        Add card
      </Button>
    </form>
  )
}
