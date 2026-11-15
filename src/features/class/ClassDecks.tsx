import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Bookmark, Check, Clock, Layers, Search, Trash2, Users } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { Reveal } from '../../components/ui/Reveal'
import { cn } from '../../components/ui/cn'
import { classText } from '../../data/classShare'
import { showToast } from '../../lib/toast'
import { useCards, useDecks } from '../flashcards/store'
import { useSemesters } from '../grades/store'
import { deleteSharedDeck, getDeck, listDecks, recordSave, type SharedDeck, type SharedDeckRow } from './api'
import { useAdmin } from './admin'
import { ClassGate, useClassReady } from './ClassGate'
import { courseOptions } from './courses'
import { savedCopy } from './payload'

const by = (d: Pick<SharedDeckRow, 'author_name'>) => d.author_name ?? 'A classmate'

/** The class library of decks: approved decks from everyone, plus your own shares and their status. */
export function ClassDecks() {
  return (
    <ClassGate>
      <Library />
    </ClassGate>
  )
}

function Library() {
  const { userId } = useClassReady()
  const [semesters] = useSemesters()
  const [decks] = useDecks()
  const [rows, setRows] = useState<SharedDeckRow[]>()
  const [failed, setFailed] = useState(false)
  const [course, setCourse] = useState('all')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string>()

  const load = () => {
    setFailed(false)
    listDecks()
      .then(setRows)
      .catch(() => setFailed(true))
  }
  useEffect(load, [])

  // what the class sees, plus your own shares (with their status); others' pending ones are for the review page
  const visible = useMemo(() => (rows ?? []).filter((r) => r.status === 'approved' || r.owner_id === userId), [rows, userId])
  const myCodes = new Set(courseOptions(semesters).mine.map((c) => c.code))
  const codes = [...new Set(visible.map((r) => r.course_code))].sort((a, b) => Number(myCodes.has(b)) - Number(myCodes.has(a)) || a.localeCompare(b))
  const q = query.trim().toLowerCase()
  const shown = visible.filter(
    (r) => (course === 'all' || r.course_code === course) && (!q || `${r.title} ${r.course_name} ${r.course_code} ${r.author_name ?? ''}`.toLowerCase().includes(q)),
  )
  const savedIds = new Set(decks.map((d) => d.source?.id).filter(Boolean))

  if (failed)
    return (
      <EmptyState
        icon={<Layers size={22} />}
        title="Couldn’t load"
        hint={classText.failed}
        action={
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        }
      />
    )
  if (!rows) return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-3xl bg-brand-50" />)}</div>
  if (!visible.length) return <EmptyState icon={<Users size={22} />} title={classText.decks.emptyTitle} hint={classText.decks.emptyHint} />

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:w-64">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={classText.decks.search} className="pl-10" aria-label={classText.decks.search} />
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {['all', ...codes].map((c) => (
            <button
              key={c}
              onClick={() => setCourse(c)}
              aria-pressed={course === c}
              className={cn(
                'h-9 shrink-0 cursor-pointer rounded-xl border px-3 text-xs font-bold transition-colors',
                course === c ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line bg-surface text-muted hover:border-brand-300 hover:text-ink',
                c !== 'all' && 'font-mono',
              )}
            >
              {c === 'all' ? 'All courses' : c}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">No decks match.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((r, i) => {
            const mine = r.owner_id === userId
            const saved = savedIds.has(r.id)
            return (
              <Reveal key={r.id} delay={Math.min(i, 8) * 0.04}>
                <button
                  onClick={() => setOpenId(r.id)}
                  className="group relative block h-full w-full cursor-pointer rounded-3xl border border-line bg-surface p-6 text-left shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift"
                >
                  <p className="font-mono text-xs font-semibold text-muted">{r.course_code}</p>
                  <h3 className="mt-1 font-display text-2xl leading-tight">{r.title}</h3>
                  <p className="mt-1 text-xs text-muted">by {mine ? 'you' : by(r)}</p>
                  <div className="mt-8 flex items-end justify-between text-xs text-muted">
                    <span>
                      <span className="font-display text-3xl text-brand-600">{r.card_count}</span> cards
                    </span>
                    <span className="flex items-center gap-1 font-semibold">
                      {mine && r.status !== 'approved' ? (
                        <>
                          <Clock size={13} /> {r.status === 'pending' ? 'Waiting for approval' : 'Not approved'}
                        </>
                      ) : saved ? (
                        <>
                          <Check size={13} /> {classText.decks.saved}
                        </>
                      ) : (
                        <>
                          <Bookmark size={13} className="transition-transform group-hover:-translate-y-0.5" /> {r.saves}
                        </>
                      )}
                    </span>
                  </div>
                </button>
              </Reveal>
            )
          })}
        </div>
      )}

      <DeckPreview id={openId} onClose={() => setOpenId(undefined)} onRemoved={(id) => setRows((rs) => rs?.filter((r) => r.id !== id))} />
    </>
  )
}

/** A shared deck's cards, with Save (or Open, once saved). The admin can remove it. */
function DeckPreview({ id, onClose, onRemoved }: { id?: string; onClose: () => void; onRemoved: (id: string) => void }) {
  const navigate = useNavigate()
  const { userId } = useClassReady()
  const { admin } = useAdmin()
  const [decks, setDecks] = useDecks()
  const [, setCards] = useCards()
  const [deck, setDeck] = useState<SharedDeck | null>()
  const [confirmRemove, setConfirmRemove] = useState(false)

  useEffect(() => {
    if (!id) return
    let live = true
    setDeck(undefined)
    getDeck(id)
      .then((d) => live && setDeck(d))
      .catch(() => live && setDeck(null))
    return () => {
      live = false
    }
  }, [id])

  const savedAs = deck && decks.find((d) => d.source?.id === deck.id)
  const mine = deck?.owner_id === userId
  const save = () => {
    if (!deck) return
    const copy = savedCopy(deck)
    setDecks((d) => [...d, copy.deck])
    setCards((c) => [...c, ...copy.cards])
    recordSave(deck.id)
    showToast(`Saved ${deck.title} to your decks`)
    onClose()
    navigate(`/flashcards/${copy.deck.id}`)
  }
  const remove = async () => {
    if (!deck) return
    setConfirmRemove(false)
    try {
      await deleteSharedDeck(deck.id)
      onRemoved(deck.id)
      onClose()
      showToast('Removed from the class library')
    } catch {
      showToast(classText.failed)
    }
  }

  return (
    <>
      <Modal open={!!id && !confirmRemove} onClose={onClose} title={deck?.title ?? 'Deck'} wide>
        {deck === undefined && <div className="h-48 animate-pulse rounded-2xl bg-brand-50" />}
        {deck === null && <p className="text-sm text-muted">This deck isn’t available anymore.</p>}
        {deck && (
          <>
            <p className="-mt-3 mb-5 text-sm text-muted">
              <span className="font-mono text-xs font-semibold">{deck.course_code}</span> · {deck.course_name} · by {mine ? 'you' : by(deck)} · {deck.card_count} cards
            </p>
            <ul className="max-h-[45dvh] space-y-2 overflow-y-auto pr-1">
              <AnimatePresence initial>
                {deck.cards.map((c, i) => (
                  <motion.li
                    key={c.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i, 10) * 0.025 }}
                    className="grid gap-1 rounded-2xl border border-line px-4 py-3 sm:grid-cols-2 sm:gap-6"
                  >
                    <p className="text-sm font-semibold whitespace-pre-line">{c.front}</p>
                    <p className="text-sm whitespace-pre-line text-muted">{c.back}</p>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              {mine ? (
                <p className="flex-1 self-center text-sm text-muted">This is your deck. Open it from My decks to edit or stop sharing.</p>
              ) : savedAs ? (
                <Button className="flex-1" icon={<Check size={16} />} onClick={() => navigate(`/flashcards/${savedAs.id}`)}>
                  {classText.decks.saved} · {classText.decks.open}
                </Button>
              ) : (
                <Button className="flex-1" icon={<Bookmark size={16} />} onClick={save}>
                  {classText.decks.save}
                </Button>
              )}
              {admin && (
                <Button variant="secondary" icon={<Trash2 size={15} />} onClick={() => setConfirmRemove(true)}>
                  Remove
                </Button>
              )}
            </div>
          </>
        )}
      </Modal>
      <Modal open={confirmRemove} onClose={() => setConfirmRemove(false)} title="Remove this deck?">
        <p className="text-sm text-muted">It disappears from the class library for everyone. Copies students already saved stay with them.</p>
        <div className="mt-6 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmRemove(false)}>
            Keep it
          </Button>
          <Button className="flex-1" icon={<Trash2 size={15} />} onClick={remove}>
            Remove
          </Button>
        </div>
      </Modal>
    </>
  )
}
