import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Crown, RefreshCw, Trophy, X } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { IconButton } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { adminText } from '../../data/admin'
import { timeAgo } from '../chat/logic'
import { clock } from '../quiz/api'
import { adminQuizDetail, adminQuizzes, type AdminQuiz, type AdminQuizDetail } from './api'
import { DailyAdmin } from './DailyAdmin'

const t = adminText.quizzes

/** Every quiz with its numbers; pick one for the full leaderboard, each student's answers, and the hardest questions. */
export function QuizzesTab() {
  const [list, setList] = useState<AdminQuiz[]>()
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<string>()

  const load = () => {
    setFailed(false)
    adminQuizzes().then(
      (l) => {
        setList(l)
        setOpen((o) => o ?? l[0]?.id)
      },
      () => setFailed(true),
    )
  }
  useEffect(load, [])

  return (
    <div className="space-y-4">
      <DailyAdmin />
      {failed && <p className="text-sm text-muted">Couldn’t load quizzes. Try again.</p>}
      {!failed && !list && <div className="h-40 animate-pulse rounded-3xl bg-brand-50" />}
      {list && !list.length && <EmptyState icon={<Trophy size={22} />} title={adminText.tabs.quizzes} hint={t.empty} />}
      {list?.map((q) => (
        <QuizBlock key={q.id} quiz={q} open={open === q.id} onToggle={() => setOpen(open === q.id ? undefined : q.id)} onRefresh={load} />
      ))}
    </div>
  )
}

function status(q: AdminQuiz) {
  if (!q.published) return t.draft
  if (q.closes_at && Date.parse(q.closes_at) < Date.now()) return t.closed
  return t.open
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-brand-50 px-4 py-3">
      <p className="text-[11px] font-bold tracking-wider text-muted uppercase">{label}</p>
      <p className="mt-1 font-display text-2xl tabular-nums">{value}</p>
    </div>
  )
}

function QuizBlock({ quiz, open, onToggle, onRefresh }: { quiz: AdminQuiz; open: boolean; onToggle: () => void; onRefresh: () => void }) {
  const [detail, setDetail] = useState<AdminQuizDetail>()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!open) return
    adminQuizDetail(quiz.id).then(setDetail, () => setDetail({ questions: [], attempts: [] }))
  }, [open, quiz.id, tick])

  const refresh = () => {
    setTick((n) => n + 1)
    onRefresh()
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
      <button onClick={onToggle} className="flex w-full cursor-pointer items-center gap-4 p-5 text-left sm:p-6" aria-expanded={open}>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gold-500 text-on-gold">
          <Trophy size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold tracking-[0.14em] text-muted uppercase">
            {status(quiz)}
            {quiz.course_code ? ` · ${quiz.course_code}` : ''}
            {quiz.year ? ` · Year ${quiz.year}` : ''}
          </span>
          <span className="block truncate font-display text-xl sm:text-2xl">{quiz.title}</span>
        </span>
        <span className="hidden shrink-0 text-right sm:block">
          <span className="block font-display text-2xl tabular-nums">
            {quiz.played}
            <span className="text-base text-muted">/{quiz.invited}</span>
          </span>
          <span className="text-xs text-muted">{t.played.toLowerCase()}</span>
        </span>
        <ChevronDown size={18} className={cn('shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="space-y-6 border-t border-line p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
                  <Stat label={t.played} value={`${quiz.played}/${quiz.invited}`} />
                  <Stat label={t.average} value={quiz.avg_score !== null ? `${quiz.avg_score}/${quiz.questions}` : '—'} />
                  <Stat label={t.best} value={quiz.best_score !== null ? `${quiz.best_score}/${quiz.questions}` : '—'} />
                  <Stat label={t.fastest} value={quiz.fastest !== null ? clock(quiz.fastest) : '—'} />
                </div>
                <IconButton label="Refresh" onClick={refresh}>
                  <RefreshCw size={16} />
                </IconButton>
              </div>
              {quiz.started > 0 && <p className="-mt-3 text-xs font-semibold text-muted">{t.inProgress(quiz.started)}</p>}

              {!detail ? (
                <div className="h-40 animate-pulse rounded-3xl bg-brand-50" />
              ) : (
                <>
                  <Leaderboard detail={detail} total={quiz.questions} />
                  <Hardest detail={detail} played={quiz.played} />
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function Leaderboard({ detail, total }: { detail: AdminQuizDetail; total: number }) {
  const [openRow, setOpenRow] = useState<number>()
  const finished = detail.attempts.filter((a) => a.finished_at)
  return (
    <div>
      <h3 className="mb-2.5 text-xs font-bold tracking-[0.14em] text-muted uppercase">{t.leaderboard}</h3>
      {detail.attempts.length === 0 ? (
        <p className="rounded-2xl bg-brand-50 px-4 py-6 text-center text-sm text-muted">{t.noPlayers}</p>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {detail.attempts.map((a, i) => {
            const done = !!a.finished_at
            const rank = done ? finished.findIndex((f) => f.score === a.score && f.seconds === a.seconds) + 1 : undefined
            const isOpen = openRow === i
            return (
              <li key={`${a.email}-${i}`}>
                <button
                  onClick={() => setOpenRow(isOpen ? undefined : i)}
                  disabled={!done}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-brand-50 disabled:cursor-default"
                >
                  <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold', rank === 1 ? 'bg-gold-500 text-on-gold' : 'bg-brand-50 text-brand-700')}>
                    {rank === 1 ? <Crown size={15} /> : (rank ?? '…')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{a.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {a.email} · {done ? timeAgo(a.finished_at!) : t.unfinished}
                    </span>
                  </span>
                  {done && (
                    <>
                      <span className="font-display text-xl tabular-nums">
                        {a.score}
                        <span className="text-sm text-muted">/{total}</span>
                      </span>
                      <span className="w-11 text-right text-xs text-muted tabular-nums">{clock(a.seconds ?? 0)}</span>
                    </>
                  )}
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && a.answers && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden bg-paper">
                      <div className="flex flex-wrap gap-1.5 px-4 py-3" aria-label={t.answers}>
                        {detail.questions.map((q, k) => {
                          const right = a.answers?.[k] === q.answer
                          const blank = a.answers?.[k] === null || a.answers?.[k] === undefined
                          return (
                            <span
                              key={k}
                              title={`Q${k + 1}: ${blank ? 'no answer' : `picked ${String.fromCharCode(65 + (a.answers?.[k] ?? 0))}`}, right is ${String.fromCharCode(65 + q.answer)}`}
                              className={cn(
                                'flex h-8 min-w-11 items-center justify-center gap-1 rounded-lg px-2 text-xs font-bold',
                                right ? 'bg-brand-500 text-on-brand' : blank ? 'bg-brand-50 text-muted' : 'bg-ink text-paper',
                              )}
                            >
                              {k + 1}
                              {right ? <Check size={12} strokeWidth={3} /> : blank ? '–' : <X size={12} strokeWidth={3} />}
                            </span>
                          )
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

function Hardest({ detail, played }: { detail: AdminQuizDetail; played: number }) {
  if (!played) return null
  const ranked = detail.questions.map((q, i) => ({ ...q, n: i + 1, pct: Math.round((q.right / played) * 100) })).sort((a, b) => a.pct - b.pct)
  return (
    <div>
      <h3 className="text-xs font-bold tracking-[0.14em] text-muted uppercase">{t.hardest}</h3>
      <p className="mb-2.5 text-xs text-muted">{t.hardestHint}</p>
      <ol className="space-y-2">
        {ranked.map((q, i) => {
          // the wrong answer most people fell for
          const trap = q.picks.map((n, k) => ({ n, k })).filter((p) => p.k !== q.answer).sort((a, b) => b.n - a.n)[0]
          return (
            <motion.li key={q.n} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.3) }} className="rounded-2xl border border-line px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold">
                  <span className="text-muted">Q{q.n}.</span> {q.q}
                </p>
                <span className="shrink-0 font-display text-xl tabular-nums">{q.pct}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-100">
                <motion.div className="h-full rounded-full bg-brand-500" initial={{ width: 0 }} animate={{ width: `${q.pct}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
              </div>
              {trap && trap.n > 0 && (
                <p className="mt-2 text-xs text-muted">
                  Most common wrong pick: {String.fromCharCode(65 + trap.k)}. {q.options[trap.k]} ({trap.n})
                </p>
              )}
            </motion.li>
          )
        })}
      </ol>
    </div>
  )
}
