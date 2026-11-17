import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Clock, Crown, Share2, Timer, Trophy, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { cn } from '../../components/ui/cn'
import { quizText as t } from '../../data/quiz'
import { shareScore } from './shareScore'
import { clock, leaderboard, listQuizzes, quizResult, startQuiz, submitQuiz, type LeaderRow, type QuizResult, type QuizRun, type QuizSummary } from './api'

const ease = [0.22, 1, 0.36, 1] as const
const saved = (id: string) => `dental-desk:quiz:${id}`

type View =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'intro'; quiz: QuizSummary }
  | { kind: 'playing'; quiz: QuizSummary; run: QuizRun; deadline: number }
  | { kind: 'done'; quiz: QuizSummary; result: QuizResult }

/** One challenge: the rules, the timed questions, then the score, the answers and the leaderboard. */
export function QuizPage() {
  const { quizId = '' } = useParams()
  const [view, setView] = useState<View>({ kind: 'loading' })

  const finish = useCallback(
    async (quiz: QuizSummary, answers: (number | null)[]) => {
      setView({ kind: 'loading' })
      try {
        const result = await submitQuiz(quiz.id, answers)
        try {
          sessionStorage.removeItem(saved(quiz.id))
        } catch {
          /* nothing saved */
        }
        setView({ kind: 'done', quiz, result })
      } catch (e) {
        // already handed in on another device: show that result
        try {
          setView({ kind: 'done', quiz, result: await quizResult(quiz.id) })
        } catch {
          setView({ kind: 'error', message: (e as Error).message })
        }
      }
    },
    [],
  )

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const quiz = (await listQuizzes()).find((q) => q.id === quizId)
        if (!live) return
        if (!quiz) return setView({ kind: 'error', message: 'This quiz isn’t open.' })
        if (quiz.my_status === 'done') return setView({ kind: 'done', quiz, result: await quizResult(quiz.id) })
        if (quiz.my_status === 'expired') return finish(quiz, [])
        setView({ kind: 'intro', quiz })
      } catch (e) {
        if (live) setView({ kind: 'error', message: (e as Error).message })
      }
    })()
    return () => {
      live = false
    }
  }, [quizId, finish])

  const begin = async (quiz: QuizSummary) => {
    setView({ kind: 'loading' })
    try {
      const run = await startQuiz(quiz.id)
      // the server's deadline, moved onto this phone's clock
      const offset = Date.parse(run.now) - Date.now()
      setView({ kind: 'playing', quiz, run, deadline: Date.parse(run.deadline) - offset })
    } catch (e) {
      setView({ kind: 'error', message: (e as Error).message })
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/quiz" className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft size={14} /> {t.title}
      </Link>
      <AnimatePresence mode="wait">
        <motion.div key={view.kind} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease }}>
          {view.kind === 'loading' && <div className="h-64 animate-pulse rounded-3xl bg-brand-50" />}
          {view.kind === 'error' && <p className="rounded-3xl bg-brand-50 px-6 py-10 text-center text-sm text-muted">{view.message}</p>}
          {view.kind === 'intro' && <Intro quiz={view.quiz} onStart={() => begin(view.quiz)} />}
          {view.kind === 'playing' && <Playing quiz={view.quiz} run={view.run} deadline={view.deadline} onFinish={(a) => finish(view.quiz, a)} />}
          {view.kind === 'done' && <Done quiz={view.quiz} result={view.result} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Intro({ quiz, onStart }: { quiz: QuizSummary; onStart: () => void }) {
  const started = quiz.my_status === 'started'
  return (
    <Card className="p-6 sm:p-8">
      <p className="text-xs font-bold tracking-[0.16em] text-muted uppercase">
        {quiz.course_code ?? t.eyebrow}
        {quiz.year ? ` · Year ${quiz.year}` : ''}
      </p>
      <h1 className="mt-2 font-display text-4xl leading-tight tracking-tight sm:text-5xl">{quiz.title}</h1>
      <ul className="mt-6 space-y-2.5">
        {t.rules(Math.round(quiz.time_limit_seconds / 60), quiz.questions).map((r, i) => (
          <motion.li key={r} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.06 }} className="flex items-start gap-2.5 text-sm">
            <Check size={16} className="mt-0.5 shrink-0 text-gold-600" />
            {r}
          </motion.li>
        ))}
      </ul>
      <Button size="lg" className="mt-8 w-full flex-row-reverse" icon={<ArrowRight size={18} />} onClick={onStart}>
        {started ? t.resume : t.start}
      </Button>
      {quiz.players > 0 && <p className="mt-3 text-center text-xs text-muted">{t.played(quiz.players)}</p>}
    </Card>
  )
}

function Playing({ quiz, run, deadline, onFinish }: { quiz: QuizSummary; run: QuizRun; deadline: number; onFinish: (answers: (number | null)[]) => void }) {
  const n = run.questions.length
  // answers survive a reload on this device; the clock is the server's anyway
  const [answers, setAnswers] = useState<(number | null)[]>(() => {
    try {
      const a = JSON.parse(sessionStorage.getItem(saved(quiz.id)) ?? 'null')
      if (Array.isArray(a) && a.length === n) return a
    } catch {
      /* start fresh */
    }
    return Array(n).fill(null)
  })
  const [i, setI] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [now, setNow] = useState(Date.now())
  const done = useRef(false)
  const total = quiz.time_limit_seconds * 1000
  const left = Math.max(0, deadline - now)

  useEffect(() => {
    try {
      sessionStorage.setItem(saved(quiz.id), JSON.stringify(answers))
    } catch {
      /* fine */
    }
  }, [answers, quiz.id])

  const handIn = useCallback(() => {
    if (done.current) return
    done.current = true
    onFinish(answers)
  }, [answers, onFinish])

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (left <= 0) handIn()
  }, [left, handIn])

  const q = run.questions[i]
  const unanswered = answers.filter((a) => a === null).length
  const pick = (o: number) => setAnswers((a) => a.map((x, k) => (k === i ? o : x)))
  const urgent = left < 30_000

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-muted">
          {i + 1} / {n}
        </p>
        <p className={cn('flex items-center gap-1.5 font-display text-2xl tabular-nums', urgent && 'text-brand-700')}>
          <Timer size={18} className={cn(urgent && 'animate-pulse')} /> {clock(left / 1000)}
        </p>
      </div>
      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-gold-100">
        <div className="h-full rounded-full bg-gold-500 transition-[width] duration-300 ease-linear" style={{ width: `${(left / total) * 100}%` }} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25, ease }}>
          <h2 className="font-display text-2xl leading-snug sm:text-3xl">{q.q}</h2>
          <div className="mt-6 space-y-2.5">
            {q.options.map((o, k) => {
              const on = answers[i] === k
              return (
                <motion.button
                  key={k}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => pick(k)}
                  aria-pressed={on}
                  className={cn(
                    'flex w-full cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-semibold transition-colors sm:text-base',
                    on ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line bg-surface hover:border-brand-300',
                  )}
                >
                  <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold', on ? 'bg-on-brand/20' : 'bg-brand-50 text-brand-700')}>
                    {String.fromCharCode(65 + k)}
                  </span>
                  <span className="pt-0.5">{o}</span>
                </motion.button>
              )
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-6 flex flex-wrap justify-center gap-1.5" aria-label="Questions">
        {run.questions.map((_, k) => (
          <button
            key={k}
            onClick={() => setI(k)}
            aria-label={`Question ${k + 1}${answers[k] === null ? ', not answered' : ''}`}
            className={cn(
              'size-8 cursor-pointer rounded-lg text-xs font-bold transition-colors',
              answers[k] !== null ? 'bg-brand-500 text-on-brand' : 'bg-brand-50 text-brand-700 hover:bg-brand-100',
              // the question on screen: outlined, whether answered or not
              k === i && 'ring-2 ring-ink ring-offset-2 ring-offset-paper',
            )}
          >
            {k + 1}
          </button>
        ))}
      </div>

      <div className="mt-6 flex gap-2">
        <Button variant="secondary" size="lg" icon={<ArrowLeft size={16} />} onClick={() => setI(i - 1)} disabled={i === 0} aria-label={t.back} />
        {i < n - 1 ? (
          <Button size="lg" className="flex-1 flex-row-reverse" icon={<ArrowRight size={18} />} onClick={() => setI(i + 1)}>
            {t.next}
          </Button>
        ) : (
          <Button size="lg" className="flex-1" icon={<Check size={18} />} onClick={() => (unanswered ? setConfirm(true) : handIn())}>
            {t.finish}
          </Button>
        )}
      </div>
      <AnimatePresence>
        {confirm && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-brand-50 px-4 py-3 text-sm">
              <span>{t.finishEarly(unanswered)}</span>
              <span className="flex shrink-0 gap-2">
                <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
                  {t.back}
                </Button>
                <Button size="sm" onClick={handIn}>
                  {t.finish}
                </Button>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Done({ quiz, result }: { quiz: QuizSummary; result: QuizResult }) {
  const [board, setBoard] = useState<LeaderRow[]>()
  useEffect(() => {
    leaderboard(quiz.id).then(setBoard, () => setBoard([]))
  }, [quiz.id])

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden p-6 text-center sm:p-8">
        <p className="text-xs font-bold tracking-[0.16em] text-muted uppercase">{quiz.title}</p>
        <motion.p initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12, delay: 0.1 }} className="mt-4 font-display text-7xl leading-none tabular-nums">
          {result.score}
          <span className="text-3xl text-muted">/{result.total}</span>
        </motion.p>
        <div className="mt-5 flex items-center justify-center gap-5 text-sm font-semibold">
          <span className="flex items-center gap-1.5">
            <Trophy size={16} className="text-gold-600" /> {t.rank(result.rank, result.players)}
          </span>
          <span className="flex items-center gap-1.5 text-muted">
            <Clock size={16} /> {clock(result.seconds)}
          </span>
        </div>
        {result.late && <p className="mt-4 text-sm text-brand-700">{t.late}</p>}
        {!result.late && <ShareButton quiz={quiz} result={result} />}
      </Card>

      <section>
        <h2 className="mb-3 text-xs font-bold tracking-[0.14em] text-muted uppercase">{t.leaderboard}</h2>
        {!board ? (
          <div className="h-40 animate-pulse rounded-3xl bg-brand-50" />
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
            {board.map((r, k) => (
              <motion.li
                key={`${r.rank}-${r.name}-${k}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(k * 0.04, 0.4) }}
                className={cn('flex items-center gap-3 px-4 py-3', r.is_me && 'bg-brand-50')}
              >
                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold', r.rank === 1 ? 'bg-gold-500 text-on-gold' : 'bg-brand-50 text-brand-700')}>
                  {r.rank === 1 ? <Crown size={15} /> : r.rank}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {r.name}
                  {r.is_me && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
                </span>
                <span className="font-display text-xl tabular-nums">{r.score}</span>
                <span className="w-12 text-right text-xs text-muted tabular-nums">{clock(r.seconds)}</span>
              </motion.li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xs font-bold tracking-[0.14em] text-muted uppercase">{t.review}</h2>
        <ol className="space-y-3">
          {result.review.map((r, k) => {
            const right = r.yours === r.answer
            return (
              <li key={k} className="rounded-3xl border border-line bg-surface p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-lg', right ? 'bg-brand-500 text-on-brand' : 'bg-ink text-paper')}>
                    {right ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                  </span>
                  <p className="text-sm font-semibold">
                    {k + 1}. {r.q}
                  </p>
                </div>
                <ul className="mt-3 space-y-1.5 pl-9 text-sm">
                  {r.options.map((o, j) => (
                    <li key={j} className={cn(j === r.answer ? 'font-semibold text-ink' : j === r.yours ? 'text-muted line-through' : 'text-muted')}>
                      {String.fromCharCode(65 + j)}. {o}
                      {j === r.answer && <Check size={13} className="ml-1 inline text-brand-500" />}
                    </li>
                  ))}
                </ul>
                {r.why && <p className="mt-3 ml-9 rounded-2xl bg-brand-50 px-3 py-2 text-xs leading-relaxed text-brand-800">{r.why}</p>}
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}

/** Sends the gold score card with the student's own link: the quiz is how classmates find the app. */
function ShareButton({ quiz, result }: { quiz: QuizSummary; result: QuizResult }) {
  const [busy, setBusy] = useState(false)
  return (
    <motion.button
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      whileTap={{ scale: 0.97 }}
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        await shareScore(quiz, result)
        setBusy(false)
      }}
      className="mx-auto mt-6 flex h-12 cursor-pointer items-center gap-2 rounded-2xl bg-gold-500 px-6 text-sm font-bold text-on-gold shadow-lift transition-transform hover:-translate-y-0.5 disabled:opacity-60"
    >
      <Share2 size={17} /> {t.share}
    </motion.button>
  )
}
