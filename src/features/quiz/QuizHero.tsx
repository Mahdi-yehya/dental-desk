import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Crown, Hourglass, Trophy, Users } from 'lucide-react'
import { quizText as t } from '../../data/quiz'
import { clock, leaderboard, listQuizzes, type LeaderRow, type QuizSummary } from './api'

/** The newest open challenge for this student's courses that they haven't taken, with who's leading. */
function useOpenQuiz() {
  const [state, setState] = useState<{ quiz: QuizSummary; leader?: LeaderRow }>()
  useEffect(() => {
    let live = true
    listQuizzes()
      .then(async (l) => {
        const quiz = l.find((q) => q.for_me && (q.my_status === 'new' || q.my_status === 'started') && (!q.closes_at || Date.parse(q.closes_at) > Date.now()))
        if (!quiz || !live) return
        setState({ quiz })
        const top = (await leaderboard(quiz.id).catch(() => []))[0]
        if (live && top) setState({ quiz, leader: top })
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  return state
}

/** "11h 20m", "45m", "under a minute" */
function left(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60_000))
  if (m < 1) return 'under a minute'
  const h = Math.floor(m / 60)
  return h ? `${h}h ${m % 60}m` : `${m}m`
}

function useNow(every = 30_000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}

/** On Today: the challenge as the biggest thing on the page, in gold (the quiz colour). */
export function QuizHero() {
  const open = useOpenQuiz()
  const now = useNow()
  if (!open) return null
  const { quiz, leader } = open
  return (
    <motion.div initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="lg:col-span-12">
      <Link
        to={`/quiz/${quiz.id}`}
        className="group relative block overflow-hidden rounded-3xl bg-gold-500 p-6 text-on-gold shadow-lift transition-transform duration-300 hover:-translate-y-1 sm:p-8"
      >
        <Trophy
          size={220}
          strokeWidth={1.2}
          className="pointer-events-none absolute -right-10 -bottom-12 opacity-15 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105"
          aria-hidden="true"
        />
        <p className="relative text-xs font-bold tracking-[0.16em] uppercase opacity-70">
          {t.heroEyebrow}
          {quiz.course_code ? ` · ${quiz.course_code}` : ''}
        </p>
        <h2 className="relative mt-2 max-w-xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">{quiz.title}</h2>
        <p className="relative mt-3 text-sm font-semibold opacity-80">{t.heroFacts(quiz.questions, Math.round(quiz.time_limit_seconds / 60))}</p>

        <div className="relative mt-6 flex flex-wrap gap-2 text-xs font-semibold">
          {quiz.closes_at && (
            <span className="flex items-center gap-1.5 rounded-xl bg-on-gold/10 px-3 py-1.5">
              <Hourglass size={13} /> {t.closesIn(left(Date.parse(quiz.closes_at) - now))}
            </span>
          )}
          <span className="flex items-center gap-1.5 rounded-xl bg-on-gold/10 px-3 py-1.5">
            <Users size={13} /> {t.played(quiz.players)}
          </span>
          <span className="flex items-center gap-1.5 rounded-xl bg-on-gold/10 px-3 py-1.5">
            <Crown size={13} /> {leader ? t.leader(leader.name.split(' ')[0], leader.score, quiz.questions, clock(leader.seconds)) : t.noLeader}
          </span>
        </div>

        <span className="relative mt-6 inline-flex h-12 items-center gap-2 rounded-2xl bg-on-gold px-5 text-sm font-bold text-gold-500 transition-transform group-hover:translate-x-1">
          {quiz.my_status === 'started' ? t.resume : t.popupCta} <ArrowRight size={18} />
        </span>
      </Link>
    </motion.div>
  )
}

const SEEN = (id: string) => `dental-desk:quiz-popup:${id}`

/** Once per challenge on each device: a pop-up on Today so nobody misses it. */
export function QuizPopup() {
  const open = useOpenQuiz()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!open || pathname !== '/today') return
    try {
      if (localStorage.getItem(SEEN(open.quiz.id))) return
    } catch {
      return
    }
    const id = setTimeout(() => setShow(true), 900) // after Today has drawn
    return () => clearTimeout(id)
  }, [open, pathname])

  const close = () => {
    setShow(false)
    try {
      if (open) localStorage.setItem(SEEN(open.quiz.id), '1')
    } catch {
      /* shows again next time */
    }
  }

  return (
    <AnimatePresence>
      {show && open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-4 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={open.quiz.title}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 40, scale: 0.95, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 300 }}
            className="w-full max-w-sm overflow-hidden rounded-3xl bg-gold-500 p-6 text-center text-on-gold shadow-lift"
          >
            <motion.div
              initial={{ scale: 0.3, rotate: -25 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', damping: 9, stiffness: 200, delay: 0.15 }}
              className="mx-auto flex size-20 items-center justify-center rounded-3xl bg-on-gold text-gold-500"
            >
              <Trophy size={38} />
            </motion.div>
            <p className="mt-5 text-xs font-bold tracking-[0.16em] uppercase opacity-70">{t.heroEyebrow}</p>
            <h2 className="mt-1 font-display text-3xl leading-tight">{open.quiz.title}</h2>
            <p className="mt-2 text-sm font-semibold opacity-80">{t.heroFacts(open.quiz.questions, Math.round(open.quiz.time_limit_seconds / 60))}</p>
            <p className="mt-3 text-sm opacity-80">
              {open.leader ? t.leader(open.leader.name.split(' ')[0], open.leader.score, open.quiz.questions, clock(open.leader.seconds)) : t.noLeader}
            </p>
            <button
              onClick={() => {
                close()
                navigate(`/quiz/${open.quiz.id}`)
              }}
              className="mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-on-gold text-sm font-bold text-gold-500 transition-transform active:scale-[0.98]"
            >
              {t.popupCta} <ArrowRight size={18} />
            </button>
            <button onClick={close} className="mt-2 h-10 w-full cursor-pointer text-sm font-semibold opacity-70 hover:opacity-100">
              {t.popupLater}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
