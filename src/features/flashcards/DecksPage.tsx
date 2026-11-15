import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, Layers, Plus, Sparkles } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { EmptyState } from '../../components/ui/EmptyState'
import { Reveal } from '../../components/ui/Reveal'
import { uid } from '../../lib/id'
import { dueCards, toothNumberingDeck, useCards, useDecks } from './store'
import { DeckForm } from './DeckForm'
import { Tabs } from '../../components/ui/Tabs'
import { classText } from '../../data/classShare'
import { classAvailable } from '../class/api'
import { ClassDecks } from '../class/ClassDecks'

type View = 'mine' | 'class'

export function DecksPage() {
  const [decks, setDecks] = useDecks()
  const [cards, setCards] = useCards()
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const view: View = classAvailable() && params.get('view') === 'class' ? 'class' : 'mine'
  const totalDue = dueCards(cards).length
  const hasToothDeck = decks.some((d) => d.name === 'Tooth numbering')

  const addToothDeck = () => {
    const { deck, cards: newCards } = toothNumberingDeck()
    setDecks((d) => [...d, deck])
    setCards((c) => [...c, ...newCards])
  }

  return (
    <>
      <PageHeader
        eyebrow="Flashcards"
        title="What to review"
        action={
          <div className="flex gap-2">
            {totalDue > 0 && (
              <Button onClick={() => navigate('/flashcards/all/study')}>Review all · {totalDue}</Button>
            )}
            <Button variant="secondary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>
              New deck
            </Button>
          </div>
        }
      />

      {classAvailable() && (
        <Tabs<View>
          value={view}
          onChange={(v) => setParams(v === 'mine' ? {} : { view: v }, { replace: true })}
          options={[
            { value: 'mine', label: classText.tabs.mine },
            { value: 'class', label: classText.tabs.class },
          ]}
          className="mb-6"
        />
      )}

      {view === 'class' ? (
        <ClassDecks />
      ) : decks.length === 0 ? (
        <EmptyState
          icon={<Layers size={22} />}
          title="No decks yet"
          hint="Make a deck for each subject, or start with the tooth numbering deck."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button icon={<Plus size={16} />} onClick={() => setCreating(true)}>
                New deck
              </Button>
              <Button variant="secondary" icon={<Sparkles size={16} />} onClick={addToothDeck}>
                Tooth numbering deck
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {decks.map((deck, i) => {
            const deckCards = cards.filter((c) => c.deckId === deck.id)
            const due = dueCards(deckCards).length
            const learned = deckCards.filter((c) => c.srs.reps > 0).length
            return (
              <Reveal key={deck.id} delay={i * 0.04}>
                <Link
                  to={`/flashcards/${deck.id}`}
                  className="group relative block h-full overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift"
                >
                  {/* stacked-card hint that fans out on hover */}
                  <div className="absolute top-6 right-6 h-10 w-8">
                    <span className="absolute inset-0 rounded-md border border-brand-200 bg-brand-50 transition-transform duration-300 group-hover:translate-x-2 group-hover:rotate-12" />
                    <span className="absolute inset-0 rounded-md border border-brand-200 bg-surface transition-transform duration-300 group-hover:-rotate-6" />
                  </div>
                  <p className="text-xs font-semibold text-muted">{deck.subject ?? 'General'}</p>
                  <h3 className="mt-1 pr-12 font-display text-2xl leading-tight">{deck.name}</h3>
                  <div className="mt-8 flex items-end justify-between">
                    <div>
                      <p className="font-display text-4xl text-brand-600">{due}</p>
                      <p className="text-xs font-semibold text-muted">due today</p>
                    </div>
                    <div className="text-right text-xs text-muted">
                      <p>{deckCards.length} cards</p>
                      <p>{learned} learned</p>
                    </div>
                  </div>
                  <div className="mt-4 h-1 overflow-hidden rounded-full bg-brand-50">
                    <motion.div
                      className="h-full rounded-full bg-brand-400"
                      initial={{ width: 0 }}
                      animate={{ width: `${deckCards.length ? (learned / deckCards.length) * 100 : 0}%` }}
                      transition={{ duration: 0.8, delay: 0.1 + i * 0.05 }}
                    />
                  </div>
                  <ArrowUpRight
                    size={18}
                    className="absolute bottom-6 left-1/2 -translate-x-1/2 text-brand-500 opacity-0 transition-all duration-300 group-hover:opacity-100"
                  />
                </Link>
              </Reveal>
            )
          })}
          {!hasToothDeck && (
            <button
              onClick={addToothDeck}
              className="group flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-brand-200 p-6 text-center transition-colors hover:border-brand-400 hover:bg-surface"
            >
              <Sparkles size={20} className="text-brand-400 transition-transform group-hover:scale-110" />
              <p className="mt-3 font-semibold">Add tooth numbering deck</p>
              <p className="mt-1 text-xs text-muted">32 cards, FDI → name & Universal</p>
            </button>
          )}
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New deck">
        <DeckForm
          submitLabel="Create deck"
          onSubmit={(v) => {
            const id = uid()
            setDecks((d) => [...d, { id, ...v, createdAt: Date.now() }])
            setCreating(false)
            navigate(`/flashcards/${id}`)
          }}
        />
      </Modal>
    </>
  )
}
