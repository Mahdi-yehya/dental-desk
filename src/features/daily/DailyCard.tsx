import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Flame, X } from 'lucide-react'
import { cn } from '../../components/ui/cn'
import { dailyText as t } from '../../data/daily'
import { dailyAnswer, dailyBoard, dailyToday, type Daily, type StreakRow } from './api'

const ease = [0.22, 1, 0.36, 1] as const

/** On Today: one hard question a day, the streak, and (once answered) why, plus the longest streaks. */
export function DailyCard() {
  const [daily, setDaily] = useState<Daily | null>()
  const [board, setBoard] = useState<StreakRow[]>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    dailyToday().then(setDaily, () => setDaily(null))
  }, [])
  const done = daily?.picked !== null && daily?.picked !== undefined
  useEffect(() => {
    if (done) dailyBoard().then(setBoard, () => setBoard([]))
  }, [done])

  if (!daily) return null

  const pick = async (i: number) => {
    if (done || busy) return
    setBusy(true)
    try {
      setDaily(await dailyAnswer(i))
    } finally {
      setBusy(false)
    }
  }
  const right = done && daily.picked === daily.answer

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease }}
      className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6 lg:col-span-12"
    >
      <span className="absolute inset-x-0 top-0 h-1.5 bg-gold-500" aria-hidden="true" />
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2.5 text-xs font-bold tracking-[0.14em] text-muted uppercase">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gold-500 text-on-gold">
            <Flame size={16} />
          </span>
          <span className="truncate">
            {t.eyebrow}
            {daily.topic ? ` · ${daily.topic}` : ''}
          </span>
        </p>
        <motion.span
          key={daily.streak}
          initial={{ scale: 0.7 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', damping: 10, stiffness: 300 }}
          className={cn(
            'flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold',
            daily.streak ? 'bg-gold-500 text-on-gold' : 'bg-brand-50 text-muted',
          )}
        >
          <Flame size={13} /> {daily.streak ? t.streak(daily.streak) : t.noStreak}
        </motion.span>
      </div>

      <h2 className="mt-3 font-display text-2xl leading-snug sm:text-3xl">{daily.q}</h2>
      {!done && <p className="mt-1 text-xs text-muted">{t.hint}</p>}

      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {daily.options.map((o, i) => {
          const isAnswer = done && i === daily.answer
          const isWrongPick = done && i === daily.picked && i !== daily.answer
          return (
            <motion.button
              key={i}
              whileTap={done ? undefined : { scale: 0.98 }}
              onClick={() => pick(i)}
              disabled={done || busy}
              className={cn(
                'flex items-start gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition-colors',
                !done && 'cursor-pointer border-line hover:border-brand-300',
                isAnswer && 'border-brand-500 bg-brand-500 text-on-brand',
                isWrongPick && 'border-line bg-brand-50 text-muted line-through',
                done && !isAnswer && !isWrongPick && 'border-line opacity-60',
              )}
            >
              <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold', isAnswer ? 'bg-on-brand/20' : 'bg-brand-50 text-brand-700')}>
                {isAnswer ? <Check size={13} strokeWidth={3} /> : isWrongPick ? <X size={13} strokeWidth={3} /> : String.fromCharCode(65 + i)}
              </span>
              <span className="pt-0.5">{o}</span>
            </motion.button>
          )
        })}
      </div>

      <AnimatePresence>
        {done && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} transition={{ duration: 0.35, ease }} className="overflow-hidden">
            <div className="mt-4 rounded-2xl bg-brand-50 px-4 py-3">
              <p className="text-sm font-bold">{right ? t.right : t.wrong}</p>
              {daily.why && <p className="mt-1 text-sm leading-relaxed text-brand-800">{daily.why}</p>}
              {daily.today_players > 0 && <p className="mt-2 text-xs text-muted">{t.todayStats(daily.today_right, daily.today_players)}</p>}
            </div>
            {board && board.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">{t.board}</p>
                <ol className="space-y-1.5">
                  {board.slice(0, 6).map((r) => (
                    <li key={`${r.rank}-${r.name}`} className={cn('flex items-center gap-3 rounded-xl px-3 py-2 text-sm', r.is_me && 'bg-brand-50')}>
                      <span className="w-5 text-xs font-bold text-muted tabular-nums">{r.rank}</span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                      <span className="flex items-center gap-1 text-xs font-bold">
                        <Flame size={12} className="text-gold-600" /> {r.streak}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <p className="mt-3 text-xs text-muted">{t.tomorrow}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  )
}
