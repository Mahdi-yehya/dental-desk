import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, Trophy } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmptyState } from '../../components/ui/EmptyState'
import { quizText as t } from '../../data/quiz'
import { clock, listQuizzes, type QuizSummary } from './api'

/** Every challenge, newest first: take it, or see your score and the leaderboard. */
export function QuizListPage() {
  const [list, setList] = useState<QuizSummary[]>()
  const [error, setError] = useState('')
  useEffect(() => {
    listQuizzes().then(setList, (e) => setError((e as Error).message))
  }, [])

  return (
    <>
      <PageHeader eyebrow={t.eyebrow} title={t.title} />
      <p className="-mt-4 mb-8 max-w-xl text-sm text-muted">{t.intro}</p>
      {error ? (
        <p className="text-sm text-muted">{error}</p>
      ) : !list ? (
        <div className="h-40 animate-pulse rounded-3xl bg-brand-50" />
      ) : list.length === 0 ? (
        <EmptyState icon={<Trophy size={22} />} title={t.title} hint={t.empty} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {list.map((q, i) => (
            <motion.div key={q.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <QuizTile quiz={q} />
            </motion.div>
          ))}
        </div>
      )}
    </>
  )
}

/** A challenge at a glance; on Today too. Open and not taken: the dark, can't-miss version. */
export function QuizTile({ quiz, className = '' }: { quiz: QuizSummary; className?: string }) {
  const open = quiz.my_status !== 'done' && quiz.my_status !== 'expired' && (!quiz.closes_at || Date.parse(quiz.closes_at) > Date.now())
  return (
    <Link
      to={`/quiz/${quiz.id}`}
      className={`group flex h-full flex-col justify-between gap-6 rounded-3xl p-6 transition-all duration-300 hover:-translate-y-1 ${
        open ? 'bg-brand-500 text-on-brand shadow-lift' : 'border border-line bg-surface shadow-soft hover:border-brand-300'
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-xs font-bold tracking-[0.14em] uppercase ${open ? 'text-on-brand/70' : 'text-muted'}`}>
            {t.eyebrow}
            {quiz.course_code ? ` · ${quiz.course_code}` : ''}
          </p>
          <p className="mt-1 font-display text-2xl leading-tight sm:text-3xl">{quiz.title}</p>
        </div>
        <Trophy size={22} className="shrink-0 transition-transform group-hover:-rotate-12" />
      </div>
      <div className="flex items-end justify-between gap-3">
        {quiz.my_status === 'done' && quiz.my_score !== null ? (
          <p>
            <span className="font-display text-4xl tabular-nums">{quiz.my_score}</span>
            <span className="text-muted">/{quiz.questions}</span>
            {quiz.my_seconds !== null && <span className="ml-2 text-xs text-muted">{clock(quiz.my_seconds)}</span>}
          </p>
        ) : (
          <p className={`text-sm font-semibold ${open ? 'text-on-brand/80' : 'text-muted'}`}>
            {quiz.questions} questions · {Math.round(quiz.time_limit_seconds / 60)} min
          </p>
        )}
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
          {open ? t.todayCta : t.todayDone} <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
      {quiz.players > 0 && <p className={`-mt-4 text-xs ${open ? 'text-on-brand/70' : 'text-muted'}`}>{t.played(quiz.players)}</p>}
    </Link>
  )
}

/** On Today: the newest open challenge the student hasn't taken, if any. */
export function QuizOnToday() {
  const [quiz, setQuiz] = useState<QuizSummary>()
  useEffect(() => {
    listQuizzes()
      .then((l) => setQuiz(l.find((q) => q.my_status === 'new' || q.my_status === 'started')))
      .catch(() => {})
  }, [])
  if (!quiz) return null
  return <QuizTile quiz={quiz} className="lg:col-span-12" />
}
