import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronLeft, RotateCcw } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { ProgressRing } from '../../components/ui/ProgressRing'
import { todayKey } from '../../lib/dates'
import { intervalLabel, RATINGS, review, type Rating } from '../../lib/srs'
import { dueCards, useCards, useDecks } from './store'
import { cn } from '../../components/ui/cn'

const ratingLabel: Record<Rating, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' }

export function StudySession() {
  const { deckId } = useParams()
  const [cards, setCards] = useCards()
  const [decks] = useDecks()
  const deck = decks.find((d) => d.id === deckId)
  const scope = deckId === 'all' ? undefined : deckId

  // queue is fixed when the session starts; "again" sends a card to the back
  const [queue, setQueue] = useState<string[]>(() => dueCards(cards, scope).map((c) => c.id))
  const [total] = useState(queue.length)
  const [done, setDone] = useState(0)
  const [flipped, setFlipped] = useState(false)

  const current = cards.find((c) => c.id === queue[0])
  const today = todayKey()

  const rate = useCallback(
    (r: Rating) => {
      if (!current) return
      setCards((all) => all.map((c) => (c.id === current.id ? { ...c, srs: review(c.srs, r, today) } : c)))
      setQueue((q) => (r === 'again' ? [...q.slice(1), q[0]] : q.slice(1)))
      if (r !== 'again') setDone((d) => d + 1)
      setFlipped(false)
    },
    [current, setCards, today],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault()
        setFlipped((f) => !f)
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        rate(RATINGS[Number(e.key) - 1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flipped, rate])

  const back = scope ? `/flashcards/${scope}` : '/flashcards'

  if (!current) {
    return (
      <div className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 14 }}>
          <ProgressRing value={1} size={120}>
            <Check size={36} className="text-brand-500" />
          </ProgressRing>
        </motion.div>
        <h1 className="mt-6 font-display text-4xl">{total === 0 ? 'Nothing due' : 'All done'}</h1>
        <p className="mt-2 text-muted">{total === 0 ? 'Come back tomorrow.' : `${done} card${done === 1 ? '' : 's'} reviewed.`}</p>
        <Link to={back} className="mt-8">
          <Button variant="secondary">Back to {deck ? deck.name : 'decks'}</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <Link to={back} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-brand-700">
          <ChevronLeft size={16} /> {deck?.name ?? 'All decks'}
        </Link>
        <span className="text-sm font-semibold text-muted tabular-nums">
          {done} / {total}
        </span>
      </div>
      <div className="mb-8 h-1 overflow-hidden rounded-full bg-brand-50">
        <motion.div className="h-full bg-brand-500" animate={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>

      {/* 3D flip card */}
      <div style={{ perspective: 1200 }}>
        <AnimatePresence mode="wait">
          <motion.button
            key={current.id + queue.length}
            onClick={() => setFlipped((f) => !f)}
            className="relative block aspect-[3/2] w-full cursor-pointer preserve-3d"
            initial={{ opacity: 0, y: 30, rotateX: -12 }}
            animate={{ opacity: 1, y: 0, rotateX: 0, rotateY: flipped ? 180 : 0 }}
            exit={{ opacity: 0, x: -80, rotate: -4 }}
            transition={{ type: 'spring', damping: 22, stiffness: 180 }}
            aria-label={flipped ? 'Show question' : 'Show answer'}
          >
            <Face>
              <p className="text-xs font-bold tracking-[0.14em] text-muted uppercase">Question</p>
              <p className="mt-4 font-display text-3xl leading-snug whitespace-pre-line sm:text-4xl">{current.front}</p>
              <p className="absolute bottom-5 text-xs text-muted">Tap or press space to flip</p>
            </Face>
            <Face back>
              <p className="text-xs font-bold tracking-[0.14em] text-on-brand/70 uppercase">Answer</p>
              <p className="mt-4 text-xl leading-relaxed whitespace-pre-line sm:text-2xl">{current.back}</p>
            </Face>
          </motion.button>
        </AnimatePresence>
      </div>

      <div className="mt-8 min-h-20">
        <AnimatePresence>
          {flipped && (
            <motion.div
              className="grid grid-cols-4 gap-2"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {RATINGS.map((r, i) => (
                <button
                  key={r}
                  onClick={() => rate(r)}
                  className={cn(
                    'group cursor-pointer rounded-2xl border px-2 py-3 text-center transition-all hover:-translate-y-0.5 active:scale-95',
                    r === 'good' ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line bg-surface hover:border-brand-300',
                  )}
                >
                  <span className="block text-sm font-semibold">{ratingLabel[r]}</span>
                  <span className={cn('block text-xs', r === 'good' ? 'text-on-brand/80' : 'text-muted')}>
                    {r === 'again' ? <RotateCcw size={12} className="inline" /> : intervalLabel(review(current.srs, r, today).interval)}
                    <span className="ml-1 hidden opacity-60 sm:inline">· {i + 1}</span>
                  </span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Face({ back, children }: { back?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'absolute inset-0 flex flex-col items-center justify-center rounded-[2rem] p-8 text-center backface-hidden',
        back ? 'bg-brand-600 text-on-brand shadow-lift' : 'border border-line bg-surface shadow-lift',
      )}
      style={back ? { transform: 'rotateY(180deg)' } : undefined}
    >
      {children}
    </div>
  )
}
