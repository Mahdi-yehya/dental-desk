import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BellRing, Megaphone, Send, Trash2, X } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Card, CardTitle } from '../../components/ui/Card'
import { Textarea } from '../../components/ui/Field'
import { cn } from '../../components/ui/cn'
import { adminText, announcementLengths } from '../../data/admin'
import { showToast } from '../../lib/toast'
import { timeAgo } from '../chat/logic'
import { createAnnouncement, deleteAnnouncement, endAnnouncement, listAnnouncements, pushAnnouncement, type Announcement } from './api'

const isCurrent = (a: Announcement) => !a.ends_at || Date.parse(a.ends_at) > Date.now()

/** Write an announcement for everyone's Today page, optionally as a phone notification too. */
export function AnnouncementsTab() {
  const t = adminText.announce
  const [list, setList] = useState<Announcement[]>()
  const [body, setBody] = useState('')
  const [days, setDays] = useState<number | null>(3)
  const [push, setPush] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    listAnnouncements()
      .then(setList)
      .catch(() => setList([]))
  }, [])

  const post = async () => {
    if (!body.trim()) return
    setBusy(true)
    try {
      const a = await createAnnouncement(body, days === null ? null : new Date(Date.now() + days * 86_400_000), push)
      setList((l) => [a, ...(l ?? [])])
      setBody('')
      setPush(false)
      if (a.push) {
        try {
          const r = await pushAnnouncement(a.id)
          showToast(`Posted, and sent to ${r.sent} phone${r.sent === 1 ? '' : 's'}`)
        } catch {
          showToast('Posted, but the phone notification couldn’t be sent')
        }
      } else showToast('Posted to everyone’s Today page')
    } catch {
      showToast('Couldn’t post. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const end = async (a: Announcement) => {
    try {
      await endAnnouncement(a.id)
      setList((l) => l?.map((x) => (x.id === a.id ? { ...x, ends_at: new Date().toISOString() } : x)))
    } catch {
      showToast('Couldn’t end it. Try again.')
    }
  }
  const remove = async (a: Announcement) => {
    try {
      await deleteAnnouncement(a.id)
      setList((l) => l?.filter((x) => x.id !== a.id))
    } catch {
      showToast('Couldn’t delete it. Try again.')
    }
  }

  const current = (list ?? []).filter(isCurrent)
  const past = (list ?? []).filter((a) => !isCurrent(a))

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card className="h-fit">
        <CardTitle>{t.new}</CardTitle>
        <div className="space-y-5">
          <Textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 500))} placeholder={t.placeholder} className="min-h-28" aria-label={t.new} />
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">{t.showFor}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {announcementLengths.map((l) => (
                <button
                  key={l.label}
                  type="button"
                  onClick={() => setDays(l.days)}
                  aria-pressed={days === l.days}
                  className={cn(
                    'h-10 cursor-pointer rounded-xl border px-2 text-sm font-semibold transition-colors active:scale-95',
                    days === l.days ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line bg-surface hover:border-brand-300',
                  )}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line px-4 py-3 transition-colors hover:border-brand-300">
            <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="mt-0.5 size-4 accent-brand-500" />
            <span className="text-sm">
              <span className="font-semibold">{t.push}</span>
              <span className="block text-xs text-muted">{t.pushHint}</span>
            </span>
          </label>
          <Button className="w-full" icon={push ? <BellRing size={16} /> : <Send size={16} />} onClick={post} disabled={busy || !body.trim()}>
            {busy ? 'Posting…' : t.send}
          </Button>
          {body.trim() && <Preview body={body.trim()} />}
        </div>
      </Card>

      <div className="space-y-6">
        <Section title={t.current} items={current} empty={list ? t.none : undefined} onEnd={end} onDelete={remove} />
        {past.length > 0 && <Section title={t.past} items={past} onDelete={remove} />}
      </div>
    </div>
  )
}

/** What students will see on Today. */
function Preview({ body }: { body: string }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted">Preview</p>
      <AnnouncementCard body={body} />
    </div>
  )
}

export function AnnouncementCard({ body, onDismiss }: { body: string; onDismiss?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-brand-500 px-4 py-3.5 text-on-brand shadow-soft">
      <Megaphone size={18} className="mt-0.5 shrink-0" />
      <p className="min-w-0 flex-1 text-sm leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{body}</p>
      {onDismiss && (
        <button onClick={onDismiss} aria-label="Dismiss" className="-m-1 shrink-0 cursor-pointer rounded-lg p-1 text-on-brand/70 transition-colors hover:bg-on-brand/10 hover:text-on-brand">
          <X size={16} />
        </button>
      )}
    </div>
  )
}

function Section({ title, items, empty, onEnd, onDelete }: { title: string; items: Announcement[]; empty?: string; onEnd?: (a: Announcement) => void; onDelete: (a: Announcement) => void }) {
  return (
    <section>
      <h2 className="mb-3 text-xs font-bold tracking-[0.14em] text-muted uppercase">{title}</h2>
      {items.length === 0 && empty && <p className="rounded-2xl border border-dashed border-brand-200 px-5 py-8 text-center text-sm text-muted">{empty}</p>}
      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {items.map((a) => (
            <motion.li key={a.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className="rounded-2xl border border-line bg-surface px-4 py-3">
              <p className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">{a.body}</p>
              <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                <span className="flex-1">
                  Posted {timeAgo(a.created_at)}
                  {a.push && ' · sent as a notification'}
                  {a.ends_at && isCurrent(a) && ` · until ${new Date(a.ends_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}
                </span>
                {onEnd && (
                  <Button size="sm" variant="ghost" onClick={() => onEnd(a)}>
                    {adminText.announce.end}
                  </Button>
                )}
                <IconButton label="Delete" onClick={() => onDelete(a)} className="size-8">
                  <Trash2 size={14} />
                </IconButton>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  )
}
