import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Clock, RefreshCw, Share2, Users, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { classText } from '../../data/classShare'
import { showToast } from '../../lib/toast'
import { useCards, useDecks, type Deck } from '../flashcards/store'
import { deckStatus, deleteSharedDeck, getDeck, updateSharedDeck, type SharedDeck, type SharedDeckRow } from './api'
import { useClassReady } from './ClassGate'
import { ShareDeckSheet } from './ShareDeckSheet'
import { applyUpdate, deckPayload, diffLabel, diffSize, diffUpdate, fingerprint } from './payload'

const ease = [0.22, 1, 0.36, 1] as const

function Bar({ icon, children, action }: { icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.3, ease }}
      className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-soft"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">{icon}</span>
      <div className="min-w-0 flex-1 text-sm">{children}</div>
      {action}
    </motion.div>
  )
}

/** On a deck's page: share it, see its approval status, send edits, or take a classmate's update. */
export function DeckShareBar({ deck }: { deck: Deck }) {
  const { ready } = useClassReady()
  const [cards] = useCards()
  const hasCards = cards.some((c) => c.deckId === deck.id)
  if (!ready) return null
  if (deck.source) return <SavedDeckBar deck={deck} />
  if (deck.shared) return <AuthorBar deck={deck} />
  if (!hasCards) return null
  return <ShareButton deck={deck} />
}

function ShareButton({ deck }: { deck: Deck }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Bar
        icon={<Users size={16} />}
        action={
          <Button size="sm" variant="secondary" icon={<Share2 size={14} />} onClick={() => setOpen(true)}>
            {classText.share.button}
          </Button>
        }
      >
        <span className="text-muted">Made a good deck? Your classmates can study it too.</span>
      </Bar>
      <ShareDeckSheet deck={deck} open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function AuthorBar({ deck }: { deck: Deck }) {
  const shared = deck.shared!
  const [cards] = useCards()
  const [, setDecks] = useDecks()
  const [row, setRow] = useState<Pick<SharedDeckRow, 'status' | 'review_note' | 'saves' | 'version'> | null>()
  const [busy, setBusy] = useState(false)
  const [confirmStop, setConfirmStop] = useState(false)
  const payload = deckPayload(deck.id, cards)
  const edited = fingerprint(deck.name, payload) !== shared.fingerprint

  const forget = () => setDecks((ds) => ds.map((d) => (d.id === deck.id ? { ...d, shared: undefined } : d)))

  useEffect(() => {
    let live = true
    deckStatus(shared.id)
      .then((r) => {
        if (!live) return
        // removed by the admin: it's an unshared deck again
        if (r === null) forget()
        else setRow(r)
      })
      .catch(() => live && setRow(undefined))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared.id])

  const sendEdits = async () => {
    if (!payload.length) return
    setBusy(true)
    try {
      await updateSharedDeck(shared.id, { title: deck.name.slice(0, 80), cards: payload })
      setDecks((ds) => ds.map((d) => (d.id === deck.id ? { ...d, shared: { ...shared, fingerprint: fingerprint(deck.name, payload) } } : d)))
      setRow(await deckStatus(shared.id))
      showToast(row?.status === 'approved' ? 'Your class has the new version' : 'Edits sent')
    } catch {
      showToast(classText.failed)
    } finally {
      setBusy(false)
    }
  }

  const stop = async () => {
    setConfirmStop(false)
    try {
      await deleteSharedDeck(shared.id)
      forget()
      showToast('No longer shared. Classmates keep the copies they saved.')
    } catch {
      showToast(classText.failed)
    }
  }

  if (row === undefined) return null
  const status = row?.status
  const icon = status === 'approved' ? <Check size={16} /> : status === 'rejected' ? <X size={16} /> : <Clock size={16} />
  const label = status === 'approved' ? classText.share.approved : status === 'rejected' ? classText.share.rejected : classText.share.pending

  return (
    <>
      <Bar
        icon={icon}
        action={
          <div className="flex gap-1.5">
            {edited && payload.length > 0 && (
              <Button size="sm" icon={<RefreshCw size={14} className={busy ? 'animate-spin' : ''} />} disabled={busy} onClick={sendEdits}>
                {classText.share.update}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setConfirmStop(true)}>
              {classText.share.stop}
            </Button>
          </div>
        }
      >
        <p className="font-semibold">
          {label}
          <span className="ml-2 font-mono text-xs font-semibold text-muted">{shared.courseCode}</span>
        </p>
        <p className="text-xs text-muted">
          {status === 'approved' && `${row?.saves ?? 0} classmate${row?.saves === 1 ? '' : 's'} saved it`}
          {status === 'pending' && classText.share.review}
          {status === 'rejected' && (row?.review_note ? `“${row.review_note}” · Edit and share again to resend.` : 'Edit and share again to resend.')}
          {edited && ` · ${classText.share.edited}`}
        </p>
      </Bar>
      <Modal open={confirmStop} onClose={() => setConfirmStop(false)} title="Stop sharing?">
        <p className="text-sm text-muted">It disappears from the class library. Your own deck stays, and classmates keep the copies they already saved.</p>
        <div className="mt-6 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmStop(false)}>
            Keep sharing
          </Button>
          <Button className="flex-1" onClick={stop}>
            Stop sharing
          </Button>
        </div>
      </Modal>
    </>
  )
}

function SavedDeckBar({ deck }: { deck: Deck }) {
  const source = deck.source!
  const [cards, setCards] = useCards()
  const [, setDecks] = useDecks()
  const [latest, setLatest] = useState<SharedDeck | null>(null)

  useEffect(() => {
    let live = true
    getDeck(source.id)
      .then((d) => live && setLatest(d))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [source.id])

  const diff = latest && latest.version > source.version ? diffUpdate(deck.id, cards, latest.cards) : null
  const markCurrent = (version: number) => setDecks((ds) => ds.map((d) => (d.id === deck.id && d.source ? { ...d, source: { ...d.source, version } } : d)))

  // a newer version with nothing different for this copy: just note it's current
  useEffect(() => {
    if (latest && diff && diffSize(diff) === 0) markCurrent(latest.version)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest?.version, diff && diffSize(diff)])

  const update = () => {
    if (!latest) return
    setCards((all) => applyUpdate(deck.id, all, latest.cards))
    markCurrent(latest.version)
    showToast('Deck updated')
  }

  const by = source.author ? `${source.author}’s` : 'a classmate’s'
  return (
    <AnimatePresence initial={false}>
      {diff && diffSize(diff) > 0 ? (
        <Bar
          key="update"
          icon={<RefreshCw size={16} />}
          action={
            <Button size="sm" onClick={update}>
              {classText.update.apply}
            </Button>
          }
        >
          <p className="font-semibold">
            {classText.update.title} · {diffLabel(diff)}
          </p>
          <p className="text-xs text-muted">{classText.update.keeps}</p>
        </Bar>
      ) : (
        <Bar key="from" icon={<Users size={16} />}>
          <p className="text-muted">
            Saved from {by} class deck <span className="font-mono text-xs font-semibold">{source.courseCode}</span>
          </p>
        </Bar>
      )}
    </AnimatePresence>
  )
}
