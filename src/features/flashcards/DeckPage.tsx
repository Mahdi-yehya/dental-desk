import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button, IconButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Label, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { EmptyState } from '../../components/ui/EmptyState'
import { intervalLabel } from '../../lib/srs'
import { daysUntil, relativeDays } from '../../lib/dates'
import { dueCards, makeCard, useCards, useDecks, type Flashcard } from './store'
import { DeckForm } from './DeckForm'
import { undoable } from '../../lib/toast'
import { DeckShareBar } from '../class/DeckShareBar'

export function DeckPage() {
  const { deckId } = useParams()
  const navigate = useNavigate()
  const [decks, setDecks] = useDecks()
  const [cards, setCards] = useCards()
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [editing, setEditing] = useState<Flashcard | null>(null)
  const [renaming, setRenaming] = useState(false)

  const deck = decks.find((d) => d.id === deckId)
  if (!deck) return <Navigate to="/flashcards" replace />

  const deckCards = cards.filter((c) => c.deckId === deck.id).sort((a, b) => b.createdAt - a.createdAt)
  const due = dueCards(deckCards).length

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!front.trim() || !back.trim()) return
    setCards((c) => [...c, makeCard(deck.id, front.trim(), back.trim())])
    setFront('')
    setBack('')
    document.getElementById('card-front')?.focus()
  }

  const removeDeck = () => {
    undoable(`Deleted ${deck.name}`, ['decks', 'cards'], () => {
      setCards((c) => c.filter((x) => x.deckId !== deck.id))
      setDecks((d) => d.filter((x) => x.id !== deck.id))
    })
    navigate('/flashcards')
  }

  return (
    <>
      <Link to="/flashcards" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-brand-700">
        <ChevronLeft size={16} /> All decks
      </Link>
      <PageHeader
        eyebrow={deck.subject ?? 'Deck'}
        title={deck.name}
        action={
          <div className="flex items-center gap-1">
            <IconButton label="Rename deck" onClick={() => setRenaming(true)}>
              <Pencil size={16} />
            </IconButton>
            <IconButton label="Delete deck" onClick={removeDeck}>
              <Trash2 size={16} />
            </IconButton>
            <Button className="ml-2" icon={<Play size={16} />} disabled={due === 0} onClick={() => navigate(`/flashcards/${deck.id}/study`)}>
              Study · {due}
            </Button>
          </div>
        }
      />

      <DeckShareBar deck={deck} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <Card className="h-fit lg:sticky lg:top-8">
          <form onSubmit={add} className="space-y-4">
            <Label label="Front">
              <Textarea id="card-front" value={front} onChange={(e) => setFront(e.target.value)} placeholder="Question" className="min-h-20" />
            </Label>
            <Label label="Back">
              <Textarea value={back} onChange={(e) => setBack(e.target.value)} placeholder="Answer" className="min-h-20" />
            </Label>
            <Button type="submit" className="w-full" icon={<Plus size={16} />} disabled={!front.trim() || !back.trim()}>
              Add card
            </Button>
          </form>
        </Card>

        <div>
          {deckCards.length === 0 ? (
            <EmptyState icon={<Plus size={22} />} title="Empty deck" hint="Add the first card on the left." />
          ) : (
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {deckCards.map((c) => {
                  const d = daysUntil(c.srs.due)
                  return (
                    <motion.li
                      key={c.id}
                      layout
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="group flex items-start gap-4 rounded-2xl border border-line bg-surface px-5 py-4 transition-colors hover:border-brand-200"
                    >
                      <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 sm:gap-6">
                        <p className="font-semibold whitespace-pre-line">{c.front}</p>
                        <p className="text-sm whitespace-pre-line text-muted">{c.back}</p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-700">
                        {d <= 0 ? 'due' : relativeDays(d)}
                        {c.srs.reps > 0 && d > 0 && ` · ${intervalLabel(c.srs.interval)}`}
                      </span>
                      <div className="flex shrink-0 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                        <IconButton label="Edit card" onClick={() => setEditing(c)} className="size-8">
                          <Pencil size={14} />
                        </IconButton>
                        <IconButton label="Delete card" onClick={() => undoable('Deleted card', ['cards'], () => setCards((all) => all.filter((x) => x.id !== c.id)))} className="size-8">
                          <Trash2 size={14} />
                        </IconButton>
                      </div>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit card">
        {editing && <CardEditForm card={editing} onSave={(f, b) => {
          setCards((all) => all.map((x) => (x.id === editing.id ? { ...x, front: f, back: b } : x)))
          setEditing(null)
        }} />}
      </Modal>

      <Modal open={renaming} onClose={() => setRenaming(false)} title="Edit deck">
        <DeckForm
          initial={deck}
          submitLabel="Save"
          onSubmit={(v) => {
            setDecks((d) => d.map((x) => (x.id === deck.id ? { ...x, ...v } : x)))
            setRenaming(false)
          }}
        />
      </Modal>

    </>
  )
}

function CardEditForm({ card, onSave }: { card: Flashcard; onSave: (front: string, back: string) => void }) {
  const [front, setFront] = useState(card.front)
  const [back, setBack] = useState(card.back)
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (front.trim() && back.trim()) onSave(front.trim(), back.trim())
      }}
    >
      <Label label="Front">
        <Textarea autoFocus value={front} onChange={(e) => setFront(e.target.value)} />
      </Label>
      <Label label="Back">
        <Textarea value={back} onChange={(e) => setBack(e.target.value)} />
      </Label>
      <Button type="submit" className="w-full">
        Save
      </Button>
    </form>
  )
}
