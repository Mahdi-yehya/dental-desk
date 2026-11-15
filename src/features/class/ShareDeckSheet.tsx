import { useState, type FormEvent } from 'react'
import { Send } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Label, Select } from '../../components/ui/Field'
import { classText } from '../../data/classShare'
import { showToast } from '../../lib/toast'
import { useProfile } from '../profile/store'
import { useSemesters } from '../grades/store'
import { useCards, useDecks, type Deck } from '../flashcards/store'
import { shareDeck } from './api'
import { courseOptions, courseTitle, guessCode } from './courses'
import { deckPayload, fingerprint } from './payload'
import { refreshPending } from './admin'

/** First share of a deck: pick its course, choose whether your name shows, send for approval. */
export function ShareDeckSheet({ deck, open, onClose }: { deck: Deck; open: boolean; onClose: () => void }) {
  const [semesters] = useSemesters()
  const [cards] = useCards()
  const [, setDecks] = useDecks()
  const [profile] = useProfile()
  const [code, setCode] = useState(() => guessCode(deck.subject, semesters) ?? '')
  const [anonymous, setAnonymous] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { mine, all } = courseOptions(semesters)
  const name = profile.name.trim()
  const payload = deckPayload(deck.id, cards)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!code || !payload.length) return
    setBusy(true)
    setError('')
    try {
      const id = await shareDeck(deck.id, {
        title: deck.name.slice(0, 80),
        course_code: code,
        course_name: courseTitle(code, semesters).slice(0, 120),
        author_name: anonymous || !name ? null : name.slice(0, 60),
        cards: payload,
      })
      setDecks((ds) => ds.map((d) => (d.id === deck.id ? { ...d, shared: { id, courseCode: code, fingerprint: fingerprint(deck.name, payload) } } : d)))
      refreshPending()
      showToast('Sent for approval')
      onClose()
    } catch {
      setError(classText.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={classText.share.title}>
      <form onSubmit={submit} className="space-y-5">
        <p className="text-sm text-muted">{classText.share.hint}</p>
        <Label label="Course">
          <Select value={code} onChange={(e) => setCode(e.target.value)} required>
            <option value="" disabled>
              Pick the course
            </option>
            {mine.length > 0 && (
              <optgroup label="Your courses">
                {mine.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Study plan">
              {all.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.title}
                </option>
              ))}
            </optgroup>
          </Select>
        </Label>

        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line px-4 py-3 transition-colors hover:border-brand-300">
          <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="size-4 accent-brand-500" />
          <span className="text-sm">
            <span className="font-semibold">{classText.share.anonymous}</span>
            <span className="block text-xs text-muted">{anonymous || !name ? 'Shown as “A classmate”' : `Shown as “${name}”`}</span>
          </span>
        </label>

        <p className="text-xs text-muted">
          {payload.length} card{payload.length === 1 ? '' : 's'} · {classText.share.review}
        </p>
        {error && <p className="text-sm font-semibold text-ink">{error}</p>}
        <Button type="submit" className="w-full" icon={<Send size={16} />} disabled={!code || !payload.length || busy}>
          {busy ? 'Sending…' : classText.share.send}
        </Button>
      </form>
    </Modal>
  )
}
