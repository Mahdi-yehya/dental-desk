import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Flame, X } from 'lucide-react'
import { cn } from '../../components/ui/cn'
import { dailyText } from '../../data/daily'
import { timeAgo } from '../chat/logic'
import { adminDaily, type AdminDailyDay } from '../daily/api'

const t = dailyText.admin
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

/** For the admin: each day's question, who answered, what they picked, and whether they were right. */
export function DailyAdmin() {
  const [days, setDays] = useState<AdminDailyDay[]>()
  const [open, setOpen] = useState<string>()
  useEffect(() => {
    adminDaily().then(
      (d) => {
        setDays(d)
        setOpen(d[0]?.day)
      },
      () => setDays([]),
    )
  }, [])

  if (!days) return <div className="h-24 animate-pulse rounded-3xl bg-brand-50" />
  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
      <div className="flex items-center gap-3 p-5 sm:p-6">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gold-500 text-on-gold">
          <Flame size={20} />
        </span>
        <span className="font-display text-xl sm:text-2xl">{t.title}</span>
      </div>
      {days.length === 0 ? (
        <p className="border-t border-line px-6 py-5 text-sm text-muted">{t.empty}</p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {days.map((d) => {
            const isOpen = open === d.day
            return (
              <li key={d.day}>
                <button onClick={() => setOpen(isOpen ? undefined : d.day)} className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left hover:bg-brand-50 sm:px-6" aria-expanded={isOpen}>
                  <span className="w-20 shrink-0 text-xs font-bold text-muted">{dayLabel(d.day)}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{d.q}</span>
                  <span className="shrink-0 text-xs font-bold tabular-nums">{d.players ? t.right(d.right, d.players) : '—'}</span>
                  <ChevronDown size={16} className={cn('shrink-0 text-muted transition-transform', isOpen && 'rotate-180')} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden bg-paper">
                      <div className="px-5 py-4 sm:px-6">
                        <p className="text-xs text-muted">
                          {d.topic} · right answer: <span className="font-semibold text-ink">{String.fromCharCode(65 + d.answer)}. {d.options[d.answer]}</span>
                        </p>
                        {d.answers.length === 0 ? (
                          <p className="mt-3 text-sm text-muted">{t.noAnswers}</p>
                        ) : (
                          <ol className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                            {d.answers.map((a, i) => (
                              <li key={`${a.email}-${i}`} className="flex items-center gap-3 px-4 py-2.5">
                                <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-lg', a.correct ? 'bg-brand-500 text-on-brand' : 'bg-ink text-paper')}>
                                  {a.correct ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-semibold">{a.name}</span>
                                  <span className="block truncate text-xs text-muted">
                                    {a.email} · picked {String.fromCharCode(65 + a.picked)} · {timeAgo(a.answered_at)}
                                  </span>
                                </span>
                                <span className="flex shrink-0 items-center gap-1 text-xs font-bold">
                                  <Flame size={12} className="text-gold-600" /> {a.streak}
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
