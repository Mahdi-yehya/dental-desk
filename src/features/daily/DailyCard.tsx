import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Flame, X } from 'lucide-react'
import { cn } from '../../components/ui/cn'
import { dailyText as t } from '../../data/daily'
import { dailyAnswer, dailyBoard, dailyToday, type Daily, type StreakRow } from './api'

const ease = [0.22, 1, 0.36, 1] as const

/** Time until midnight in Beirut, when the next question appears: "6h 12m". */
function untilTomorrow(now = Date.now()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]),
  )
  const mins = 24 * 60 - (Number(parts.hour) * 60 + Number(parts.minute))
  const h = Math.floor(mins / 60)
  return h ? `${h}h ${mins % 60}m` : `${mins}m`
}

/**
 * On Today: one hard question a day on the app's dark spotlight card, the streak in gold,
 * one try, then the answer, why, how the class did, and the longest streaks.
 */
export function DailyCard() {
  const [daily, setDaily] = useState<Daily | null>()
  const [board, setBoard] = useState<StreakRow[]>()
  const [busy, setBusy] = useState(false)
  const [, tick] = useState(0)

  useEffect(() => {
    dailyToday().then(setDaily, () => setDaily(null))
  }, [])
  const done = daily?.picked !== null && daily?.picked !== undefined
  useEffect(() => {
    if (!done) return
    dailyBoard().then(setBoard, () => setBoard([]))
    const id = setInterval(() => tick((n) => n + 1), 60_000)
    return () => clearInterval(id)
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
  const pct = daily.today_players ? Math.round((daily.today_right / daily.today_players) * 100) : 0

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease }}
      className="rounded-3xl bg-spot p-5 text-on-spot shadow-lift sm:p-7 lg:col-span-12"
    >
      {/* what it is, and the streak */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2.5 text-xs font-bold tracking-[0.16em] uppercase">
            <motion.span
              animate={{ scale: [1, 1.08, 1], rotate: [0, -4, 3, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gold-500 text-on-gold"
            >
              <Flame size={18} />
            </motion.span>
            {t.eyebrow}
          </p>
          {daily.topic && <span className="mt-3 inline-block rounded-lg bg-on-spot/10 px-2.5 py-1 text-xs font-semibold">{daily.topic}</span>}
        </div>
        <motion.div key={daily.streak} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 11, stiffness: 260 }} className="shrink-0 text-right">
          <p className={cn('flex items-center justify-end gap-1 font-display text-4xl leading-none tabular-nums', daily.streak ? 'text-gold-500' : 'opacity-40')}>
            <Flame size={26} className={daily.streak ? 'fill-gold-500/30' : ''} />
            {daily.streak}
          </p>
          <p className="mt-1 text-[11px] font-bold tracking-wider uppercase opacity-60">{t.streakLabel(daily.streak)}</p>
        </motion.div>
      </div>

      {/* the question */}
      <h2 className="mt-5 font-display text-[1.7rem] leading-snug sm:text-4xl">{daily.q}</h2>
      {!done && <p className="mt-2 text-sm opacity-60">{t.oneTry(daily.today_players)}</p>}

      <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {daily.options.map((o, i) => {
          const isAnswer = done && i === daily.answer
          const isWrongPick = done && i === daily.picked && i !== daily.answer
          return (
            <motion.button
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.06, duration: 0.35, ease }}
              whileTap={done ? undefined : { scale: 0.98 }}
              onClick={() => pick(i)}
              disabled={done || busy}
              className={cn(
                'flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-semibold transition-all sm:text-base',
                !done && 'cursor-pointer border-on-spot/15 hover:-translate-y-0.5 hover:border-on-spot/40 hover:bg-on-spot/5',
                isAnswer && 'border-gold-500 bg-gold-500 text-on-gold',
                isWrongPick && 'border-on-spot/15 bg-on-spot/10 line-through opacity-70',
                done && !isAnswer && !isWrongPick && 'border-on-spot/10 opacity-40',
              )}
            >
              <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold', isAnswer ? 'bg-on-gold/15' : 'bg-on-spot/10')}>
                {isAnswer ? <Check size={14} strokeWidth={3} /> : isWrongPick ? <X size={14} strokeWidth={3} /> : String.fromCharCode(65 + i)}
              </span>
              <span className="pt-0.5">{o}</span>
            </motion.button>
          )
        })}
      </div>

      {/* after answering: the result, why, the class, the streaks */}
      <AnimatePresence>
        {done && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} transition={{ duration: 0.4, ease }} className="overflow-hidden">
            <div className="mt-5 rounded-2xl bg-on-spot/10 p-4 sm:p-5">
              <motion.p
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', damping: 12, delay: 0.1 }}
                className={cn('flex items-center gap-2 font-display text-2xl', right && 'text-gold-500')}
              >
                {right ? <Check size={22} strokeWidth={3} /> : <X size={22} strokeWidth={3} />}
                {right ? t.rightTitle : t.wrongTitle}
              </motion.p>
              {daily.why && <p className="mt-2 text-sm leading-relaxed opacity-85">{daily.why}</p>}
              {daily.today_players > 0 && (
                <div className="mt-4">
                  <div className="h-1.5 overflow-hidden rounded-full bg-on-spot/10">
                    <motion.div className="h-full rounded-full bg-gold-500" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease, delay: 0.2 }} />
                  </div>
                  <p className="mt-1.5 text-xs opacity-60">{t.todayStats(daily.today_right, daily.today_players)}</p>
                </div>
              )}
            </div>

            {board && board.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-bold tracking-[0.14em] uppercase opacity-60">{t.board}</p>
                <ol className="space-y-1">
                  {board.slice(0, 5).map((r, i) => (
                    <motion.li
                      key={`${r.rank}-${r.name}`}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.25 + i * 0.05 }}
                      className={cn('flex items-center gap-3 rounded-xl px-3 py-2 text-sm', r.is_me ? 'bg-on-spot/10' : '')}
                    >
                      <span className="w-5 text-xs font-bold tabular-nums opacity-50">{r.rank}</span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                      <span className="flex items-center gap-1 text-sm font-bold text-gold-500">
                        <Flame size={14} /> {r.streak}
                      </span>
                    </motion.li>
                  ))}
                </ol>
              </div>
            )}
            <p className="mt-4 text-xs font-semibold opacity-60">{t.nextIn(untilTomorrow())}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  )
}
