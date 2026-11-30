import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { format } from 'date-fns'
import { ArrowUpRight, Lightbulb, MessageCircle, Play, Plus } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { Reveal } from '../../components/ui/Reveal'
import { cn } from '../../components/ui/cn'
import { daysUntil, formatDuration, fromKey, greeting, todayKey, weekdayIndex } from '../../lib/dates'
import { uid } from '../../lib/id'
import { useNow } from '../../hooks/useNow'
import { useExams, useSessions, timer, useTimer } from '../exams/store'
import { useThreads } from '../chat/unread'
import { AnnouncementBanner } from '../announcements/AnnouncementBanner'
import { titleOf } from '../chat/logic'
import { blockStyle, toMinutes, useBlocks, useTodos } from '../planner/store'
import { TodoItem } from '../planner/TodoItem'
import { useSetupDone } from '../setup/store'
import { firstName, useProfile } from '../profile/store'
import { useSemesters } from '../grades/store'
import { useRequirementsFor } from '../course/store'
import { doneCount, dueSoon } from '../course/requirements'
import { FeedbackForm } from '../feedback/FeedbackForm'
import { feedbackText } from '../../data/feedback'
import { Modal } from '../../components/ui/Modal'
import { FirstMarkCard, hasAnyMark } from '../grades/FirstMarkCard'
import { QuizHero, QuizPopup } from '../quiz/QuizHero'
import { DailyCard } from '../daily/DailyCard'
import { NotifyPrompt } from '../../components/layout/NotifyPrompt'
import { gradesText } from '../../data/grades'
import { bandForCourse, cgpa, coursePercent, formatGpa, formatPercent, sgpa } from '../../lib/gpa'

export function TodayPage() {
  const now = new Date()
  const [setupDone] = useSetupDone()
  const [profile] = useProfile()
  const name = firstName(profile)
  // new students, and anyone who did an older setup: walk through setup first
  if (!setupDone) return <Navigate to="/setup" replace />
  return (
    <>
      <header className="mb-8 sm:mb-10">
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-2 text-xs font-bold tracking-[0.16em] text-brand-500 uppercase">
          {format(now, 'EEEE d MMMM')}
          {profile.year && <span className="text-muted"> · Year {profile.year}</span>}
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display text-4xl leading-none tracking-tight sm:text-6xl"
        >
          {greeting(now)}
          {name && (
            <>
              , <span className="text-brand-400">{name}</span>
            </>
          )}
        </motion.h1>
      </header>

      <AnnouncementBanner />

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <QuizHero />
        <DailyCard />
        <GradesGlance />
        <Reveal className="lg:col-span-7">
          <NextExam />
        </Reveal>
        <Reveal className="lg:col-span-5" delay={0.05}>
          <ChatReplies />
        </Reveal>
        <Reveal className="lg:col-span-4" delay={0.1}>
          <TodaySchedule />
        </Reveal>
        <Reveal className="lg:col-span-5" delay={0.15}>
          <TodayTodos />
        </Reveal>
        <Reveal className="lg:col-span-3" delay={0.2}>
          <StudyToday />
        </Reveal>
        <RequirementsDue />
      </div>

      <FeedbackLink />
      <QuizPopup />
      <NotifyPrompt />
    </>
  )
}

/** The first thing on Today: the first-mark prompt for new students, then the current semester's grades. */
function GradesGlance() {
  const [semesters] = useSemesters()
  if (!semesters.some((s) => s.courses.length)) return null
  if (!hasAnyMark(semesters)) return <FirstMarkCard className="lg:col-span-12" />

  const t = gradesText.today
  const semester = [...semesters].reverse().find((s) => s.courses.length)!
  const graded = semester.courses.filter((c) => coursePercent(c) !== undefined || bandForCourse(c))
  return (
    <Reveal className="lg:col-span-12">
      <Link
        to="/grades"
        className="group flex flex-col gap-5 rounded-3xl border border-line bg-surface p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift sm:flex-row sm:items-center sm:p-6"
      >
        <div className="flex shrink-0 items-end gap-6">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-muted uppercase">{t.eyebrow}</p>
            <p className="mt-2 font-display text-5xl leading-none tabular-nums">{formatGpa(sgpa(semester))}</p>
            <p className="mt-1 text-[11px] font-bold tracking-wider text-muted uppercase">{t.sgpa}</p>
          </div>
          <div className="pb-0.5">
            <p className="font-display text-2xl leading-none tabular-nums text-muted">{formatGpa(cgpa(semesters))}</p>
            <p className="mt-1 text-[11px] font-bold tracking-wider text-muted uppercase">{t.cgpa}</p>
          </div>
        </div>
        <ul className="flex min-w-0 flex-1 flex-wrap gap-2 sm:justify-end">
          {graded.slice(0, 6).map((c) => {
            const pct = coursePercent(c)
            return (
              <li key={c.id} className="flex h-9 max-w-[14rem] items-center gap-2 rounded-xl bg-brand-50 px-3 text-sm">
                <span className="truncate font-semibold">{c.code || c.name}</span>
                <span className="shrink-0 font-display tabular-nums">{pct !== undefined ? `${formatPercent(pct)}%` : bandForCourse(c)?.letter}</span>
              </li>
            )
          })}
          <li className="flex h-9 items-center gap-1 px-1 text-sm font-semibold text-brand-600">
            {t.open} <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </li>
        </ul>
      </Link>
    </Reveal>
  )
}

function NextExam() {
  const [exams] = useExams()
  const today = todayKey()
  const upcoming = exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  const next = upcoming[0]

  if (!next) {
    return (
      <Link to="/exams" className="group flex h-full min-h-44 flex-col justify-between rounded-3xl border border-dashed border-brand-200 p-6 transition-colors hover:border-brand-400 hover:bg-surface">
        <p className="text-xs font-bold tracking-[0.14em] text-muted uppercase">Next exam</p>
        <p className="flex items-center gap-2 font-display text-2xl">
          Add your exam dates <ArrowUpRight size={20} className="text-brand-500 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
        </p>
      </Link>
    )
  }
  const d = daysUntil(next.date)
  return (
    <Link
      to="/exams"
      className="group relative flex h-full min-h-44 flex-col justify-between overflow-hidden rounded-3xl bg-brand-500 p-6 text-on-brand shadow-lift transition-transform duration-300 hover:-translate-y-1 sm:p-7"
    >
      <div className="flex items-start justify-between">
        <p className="text-xs font-bold tracking-[0.14em] text-on-brand/80 uppercase">Next exam</p>
        <ArrowUpRight size={20} className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
      </div>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="line-clamp-2 font-display text-2xl leading-tight sm:text-3xl">{next.title}</p>
          <p className="truncate text-sm text-on-brand/80">
            {next.subject} · {format(fromKey(next.date), 'EEE d MMM')}
          </p>
          {upcoming.length > 1 && <p className="mt-2 text-xs text-on-brand/80">+{upcoming.length - 1} more coming up</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-7xl leading-none tabular-nums sm:text-8xl">{d}</p>
          <p className="text-xs font-semibold text-on-brand/80">{d === 0 ? 'today' : d === 1 ? 'day left' : 'days left'}</p>
        </div>
      </div>
    </Link>
  )
}

/** New replies in the Chat threads you're in. */
function ChatReplies() {
  const navigate = useNavigate()
  const { unread, threads } = useThreads()
  const shown = unread.slice(0, 3)
  return (
    <Card className="flex h-full flex-col">
      <CardTitle>Chat</CardTitle>
      <div className="flex items-end gap-3">
        <p className="font-display text-6xl leading-none text-brand-600 tabular-nums">{unread.length}</p>
        <p className="pb-1 text-sm text-muted">{unread.length === 1 ? 'thread with new replies' : 'threads with new replies'}</p>
      </div>
      {shown.length > 0 && (
        <ul className="mt-4 space-y-1 text-sm">
          {shown.map((t) => (
            <li key={t.post_id}>
              <Link to={`/chat/post/${t.post_id}`} className="flex justify-between gap-3 text-muted transition-colors hover:text-ink">
                <span className="truncate">{t.deleted ? '[deleted]' : titleOf(t.body, 60)}</span>
                <span className="shrink-0 font-mono text-xs font-semibold">{t.course_code}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto pt-5">
        <Button className="w-full" variant={unread.length ? 'primary' : 'secondary'} icon={<MessageCircle size={16} />} onClick={() => navigate(shown.length === 1 ? `/chat/post/${shown[0].post_id}` : '/chat')}>
          {unread.length ? 'Read replies' : threads.length ? 'Open Chat' : 'Ask your class'}
        </Button>
      </div>
    </Card>
  )
}

function TodaySchedule() {
  const [blocks] = useBlocks()
  const nowMs = useNow(true, 60_000)
  const now = new Date(nowMs)
  const mins = now.getHours() * 60 + now.getMinutes()
  const today = blocks.filter((b) => b.day === weekdayIndex(now)).sort((a, b) => a.start.localeCompare(b.start))

  return (
    <Card className="h-full">
      <CardTitle action={<Link to="/planner" className="text-xs font-semibold text-brand-600 hover:underline">Week</Link>}>Today</CardTitle>
      {today.length === 0 ? (
        <p className="font-display text-xl text-muted">Nothing scheduled.</p>
      ) : (
        <ol className="relative space-y-2 before:absolute before:top-2 before:bottom-2 before:left-[3.25rem] before:w-px before:bg-line">
          {today.map((b) => {
            const current = mins >= toMinutes(b.start) && mins < toMinutes(b.end)
            const past = mins >= toMinutes(b.end)
            return (
              <li key={b.id} className={cn('relative flex items-center gap-4', past && 'opacity-45')}>
                <span className="w-10 shrink-0 text-right text-xs font-bold text-muted tabular-nums">{b.start}</span>
                <span className={cn('relative z-10 size-2.5 shrink-0 rounded-full border-2 border-surface', current ? 'bg-brand-500 ring-4 ring-brand-100' : 'bg-brand-200')} />
                <span className={cn('min-w-0 flex-1 truncate rounded-xl px-3 py-2 text-sm font-semibold', blockStyle[b.kind])}>
                  {b.title}
                  {b.place && <span className="font-normal opacity-75"> · {b.place}</span>}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}

function TodayTodos() {
  const [todos, setTodos] = useTodos()
  const [text, setText] = useState('')
  const today = todayKey()
  const shown = todos
    .filter((t) => !t.done && (!t.due || t.due <= today))
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
    .slice(0, 6)
  const doneToday = todos.filter((t) => t.done && t.due === today).length

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setTodos((t) => [{ id: uid(), text: text.trim(), due: today, done: false, createdAt: Date.now() }, ...t])
    setText('')
  }

  return (
    <Card className="h-full">
      <CardTitle action={doneToday > 0 && <span className="text-xs font-semibold text-brand-600">{doneToday} done</span>}>To-do</CardTitle>
      <form onSubmit={add} className="flex gap-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add for today…" />
        <Button type="submit" variant="secondary" aria-label="Add to-do" disabled={!text.trim()} className="w-11 shrink-0 px-0">
          <Plus size={18} />
        </Button>
      </form>
      <ul className="mt-2 divide-y divide-line">
        <AnimatePresence initial={false}>
          {shown.map((t) => (
            <TodoItem key={t.id} todo={t} onToggle={() => setTodos((all) => all.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} />
          ))}
        </AnimatePresence>
      </ul>
      {shown.length === 0 && <p className="mt-4 text-sm text-muted">Nothing left for today.</p>}
    </Card>
  )
}

function StudyToday() {
  const [sessions] = useSessions()
  const [t] = useTimer()
  const navigate = useNavigate()
  const today = todayKey()
  const minutes = sessions.filter((s) => s.date === today).reduce((a, s) => a + s.minutes, 0)
  return (
    <Card className="flex h-full flex-col">
      <CardTitle>Studied today</CardTitle>
      <p className="font-display text-5xl leading-none tabular-nums">{formatDuration(minutes)}</p>
      <div className="mt-auto pt-5">
        <Button
          variant="secondary"
          className="w-full"
          icon={<Play size={16} />}
          onClick={() => {
            if (t.status !== 'running') timer.start()
            navigate('/exams')
          }}
        >
          {t.status === 'running' ? 'Running' : 'Focus'}
        </Button>
      </div>
    </Card>
  )
}

/** Unfinished preclinic requirements due within a week. Hidden when there are none. */
function RequirementsDue() {
  const [semesters] = useSemesters()
  const courses = semesters.flatMap((s) => s.courses)
  const byCourse = useRequirementsFor(courses.map((c) => c.id))
  const items = dueSoon(byCourse, todayKey()).slice(0, 4)
  if (!items.length) return null
  const courseOf = (id: string) => courses.find((c) => c.id === id)
  return (
    <Reveal className="lg:col-span-12" delay={0.25}>
      <Card>
        <CardTitle>Requirements due soon</CardTitle>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map(({ courseId, requirement: r, days }) => (
            <li key={r.id}>
              <Link
                to={`/grades/${courseId}?tab=requirements`}
                className="group flex items-center gap-3 rounded-2xl border border-line px-4 py-3 transition-all hover:-translate-y-0.5 hover:border-brand-300"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.name}</p>
                  <p className="truncate text-xs text-muted">
                    {courseOf(courseId)?.code ?? courseOf(courseId)?.name} ·{' '}
                    <span className={cn('font-semibold', days < 0 ? 'text-ink' : 'text-brand-700')}>
                      {days < 0 ? `overdue by ${-days} day${days === -1 ? '' : 's'}` : days === 0 ? 'due today' : `due in ${days} day${days === 1 ? '' : 's'}`}
                    </span>
                  </p>
                </div>
                <p className="shrink-0 font-display text-xl tabular-nums">
                  {doneCount(r)}
                  <span className="text-muted">/{r.target}</span>
                </p>
                <ArrowUpRight size={16} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </Reveal>
  )
}

/** A quiet way in to feedback, at the end of Today. */
function FeedbackLink() {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-10 text-center">
      <button onClick={() => setOpen(true)} className="group inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-muted transition-colors hover:text-ink">
        <Lightbulb size={16} className="transition-transform group-hover:-rotate-12" /> {feedbackText.todayLink}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={feedbackText.title}>
        <p className="-mt-2 mb-4 text-sm text-muted">{feedbackText.intro}</p>
        <FeedbackForm onSent={() => setOpen(false)} showHistory={false} />
      </Modal>
    </div>
  )
}
