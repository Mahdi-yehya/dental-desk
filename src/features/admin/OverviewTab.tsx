import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, Flag, Lightbulb, VolumeX } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Card, CardTitle } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { adminText } from '../../data/admin'
import { overview, type Overview } from './api'
import { ColumnChart } from './ColumnChart'
import { newFeedbackCount } from '../feedback/api'

const ease = [0.22, 1, 0.36, 1] as const

/** The numbers: students, activity, and Chat per day. */
export function OverviewTab({ onOpen }: { onOpen: (tab: 'moderation' | 'students' | 'feedback') => void }) {
  const [data, setData] = useState<Overview>()
  const [failed, setFailed] = useState(false)
  const [feedback, setFeedback] = useState(0)
  const load = () => {
    setFailed(false)
    newFeedbackCount().then(setFeedback).catch(() => {})
    overview()
      .then(setData)
      .catch(() => setFailed(true))
  }
  useEffect(load, [])

  if (failed)
    return (
      <EmptyState
        icon={<Flag size={22} />}
        title="Couldn’t load"
        hint="Check your connection and try again."
        action={
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        }
      />
    )
  if (!data) return <div className="grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-3xl bg-brand-50" />)}</div>

  const t = adminText.overview
  const tiles = [
    { label: t.students, value: data.students },
    { label: t.newWeek, value: data.new_week },
    { label: t.activeToday, value: data.active_today },
    { label: t.activeWeek, value: data.active_week },
  ]
  const chat = data.chat.map((d) => ({
    day: d.day,
    value: d.questions + d.replies + d.messages,
    parts: [
      { label: 'Questions', value: d.questions },
      { label: 'Replies', value: d.replies },
      { label: 'Messages', value: d.messages },
    ],
  }))

  return (
    <div className="space-y-4">
      {(data.reports > 0 || data.muted > 0 || feedback > 0) && (
        <div className="flex flex-wrap gap-2">
          {feedback > 0 && (
            <button onClick={() => onOpen('feedback')} className="group inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-500 px-3.5 py-2 text-sm font-semibold text-on-brand transition-transform active:scale-95">
              <Lightbulb size={15} /> {feedback} new feedback
              <ArrowUpRight size={15} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          )}
          {data.reports > 0 && (
            <button onClick={() => onOpen('moderation')} className="group inline-flex cursor-pointer items-center gap-2 rounded-xl bg-ink px-3.5 py-2 text-sm font-semibold text-paper transition-transform active:scale-95">
              <Flag size={15} /> {data.reports} report{data.reports === 1 ? '' : 's'} to check
              <ArrowUpRight size={15} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          )}
          {data.muted > 0 && (
            <button onClick={() => onOpen('moderation')} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold transition-colors hover:border-brand-300">
              <VolumeX size={15} /> {data.muted} muted
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.4, ease }}>
            <Card className="h-full p-5 sm:p-5">
              <p className="text-xs font-semibold text-muted">{s.label}</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight">{s.value.toLocaleString('en')}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardTitle>{t.signups}</CardTitle>
          <p className="-mt-2 mb-4 text-xs text-muted">{t.signupsHint}</p>
          <ColumnChart data={data.signups.map((d) => ({ day: d.day, value: d.count }))} unit="sign-ups" />
        </Card>
        <Card>
          <CardTitle>{t.chat}</CardTitle>
          <p className="-mt-2 mb-4 text-xs text-muted">{t.chatHint}</p>
          <ColumnChart data={chat} unit="posts" />
        </Card>
      </div>

      <Card>
        <CardTitle>{t.busiest}</CardTitle>
        {data.busiest.length === 0 ? (
          <p className="text-sm text-muted">{t.quiet}</p>
        ) : (
          <ol className="space-y-2">
            {data.busiest.map((c) => {
              const share = c.count / data.busiest[0].count
              return (
                <li key={c.course_code}>
                  <Link to={`/chat/${c.course_code}`} className="group flex items-center gap-3">
                    <span className="w-20 shrink-0 font-mono text-xs font-semibold">{c.course_code}</span>
                    <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-brand-50">
                      <motion.span className="absolute inset-y-0 left-0 rounded-full bg-brand-500" initial={{ width: 0 }} animate={{ width: `${share * 100}%` }} transition={{ duration: 0.6, ease }} />
                    </span>
                    <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums">{c.count}</span>
                  </Link>
                </li>
              )
            })}
          </ol>
        )}
      </Card>
    </div>
  )
}
