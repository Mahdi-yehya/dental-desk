import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Send } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Textarea } from '../../components/ui/Field'
import { cn } from '../../components/ui/cn'
import { feedbackKinds, feedbackText, type FeedbackKind } from '../../data/feedback'
import { useSync } from '../../lib/sync'
import { showToast } from '../../lib/toast'
import { timeAgo } from '../chat/logic'
import { myFeedback, sendFeedback, type Feedback } from './api'

/** Pick a kind, write it, send. Below: what the student sent before and whether it's done. */
export function FeedbackForm({ onSent, showHistory = true }: { onSent?: () => void; showHistory?: boolean }) {
  const { userId } = useSync()
  const [kind, setKind] = useState<FeedbackKind>('idea')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<Feedback[]>([])

  const load = useCallback(() => {
    if (userId) myFeedback(userId).then(setHistory).catch(() => {})
  }, [userId])
  useEffect(load, [load])

  if (!userId) return <p className="text-sm text-muted">Sign in to send feedback.</p>

  const send = async () => {
    if (!body.trim()) return
    setBusy(true)
    try {
      await sendFeedback(kind, body)
      setBody('')
      showToast(feedbackText.sent)
      load()
      onSent?.()
    } catch (e) {
      showToast((e as Error).message === 'limit' ? feedbackText.limit : 'Couldn’t send. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kind of feedback">
        {feedbackKinds.map((k) => (
          <button
            key={k.value}
            type="button"
            role="radio"
            aria-checked={kind === k.value}
            onClick={() => setKind(k.value)}
            className={cn(
              'h-10 cursor-pointer rounded-xl border px-3.5 text-sm font-semibold transition-colors active:scale-95',
              kind === k.value ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line bg-surface hover:border-brand-300',
            )}
          >
            {k.label}
          </button>
        ))}
      </div>
      <Textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 2000))} placeholder={feedbackText.placeholder[kind]} className="min-h-28" aria-label={feedbackText.title} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{feedbackText.linked}</p>
        <Button icon={<Send size={16} />} onClick={send} disabled={busy || !body.trim()}>
          {busy ? 'Sending…' : feedbackText.send}
        </Button>
      </div>

      {showHistory && history.length > 0 && (
        <div className="border-t border-line pt-4">
          <p className="mb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">{feedbackText.yours}</p>
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {history.map((f) => (
                <motion.li key={f.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-3 text-sm">
                  <span
                    className={cn(
                      'mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold',
                      f.status === 'done' ? 'bg-brand-500 text-on-brand' : 'bg-brand-50 text-brand-700',
                    )}
                  >
                    {f.status === 'done' && <Check size={11} />}
                    {feedbackText.status[f.status]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 [overflow-wrap:anywhere]">{f.body}</span>
                    <span className="text-xs text-muted">
                      {feedbackKinds.find((k) => k.value === f.kind)?.label} · {timeAgo(f.created_at)}
                    </span>
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}
    </div>
  )
}
