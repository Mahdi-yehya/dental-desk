import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, MessageCircle, MessagesSquare, Search, Users } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Input } from '../../components/ui/Field'
import { Reveal } from '../../components/ui/Reveal'
import { cn } from '../../components/ui/cn'
import { chatText } from '../../data/chat'
import { useSemesters } from '../grades/store'
import { classSizes, courseStats } from './api'
import { ChatGate } from './ChatGate'
import { courseOptions, type CodedCourse } from './courses'
import { isUnread, timeAgo, titleOf } from './logic'
import { useThreads } from './unread'
import { useRooms } from './LiveRoom'
import { RulesLink } from './ChatRules'
import { InviteButton } from '../invite/InviteButton'

/** Chat's front door: threads you're in, your courses, then every course. */
export function ChatHome() {
  return (
    <>
      <PageHeader
        eyebrow={chatText.home.eyebrow}
        title={chatText.home.title}
        action={
          <div className="flex items-center gap-4">
            <RulesLink />
            <InviteButton size="sm" variant="secondary" label="Invite" />
          </div>
        }
      />
      <ChatGate>
        <Home />
      </ChatGate>
    </>
  )
}

function Home() {
  const [semesters] = useSemesters()
  const { threads, seen } = useThreads()
  const rooms = useRooms()
  const [stats, setStats] = useState<Map<string, { posts: number; last: string }>>(new Map())
  const [sizes, setSizes] = useState<Map<string, number>>(new Map())
  const [query, setQuery] = useState('')
  useEffect(() => {
    courseStats().then(setStats).catch(() => {})
    classSizes().then(setSizes).catch(() => {})
  }, [])

  const { mine, all } = courseOptions(semesters)
  const q = query.trim().toLowerCase()
  // busiest courses first, then study-plan order
  const others = useMemo(() => {
    const list = all.filter((c) => !q || `${c.code} ${c.title}`.toLowerCase().includes(q))
    return [...list].sort((a, b) => (stats.get(b.code)?.last ?? '').localeCompare(stats.get(a.code)?.last ?? ''))
  }, [all, q, stats])
  const shownThreads = threads.filter((t) => !t.deleted || t.reply_count > 0).slice(0, 6)

  return (
    <div className="space-y-10">
      {shownThreads.length > 0 && (
        <section>
          <SectionTitle>{chatText.home.threads}</SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
            {shownThreads.map((t, i) => {
              const unread = isUnread(t, seen)
              return (
                <motion.li key={t.post_id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                  <Link to={`/chat/post/${t.post_id}`} className="group flex items-center gap-3 px-5 py-4 transition-colors hover:bg-brand-50/60">
                    <span className={cn('size-2 shrink-0 rounded-full transition-colors', unread ? 'bg-brand-500' : 'bg-transparent')} aria-label={unread ? 'New replies' : undefined} />
                    <div className="min-w-0 flex-1">
                      <p className={cn('truncate text-sm', unread ? 'font-bold' : 'font-semibold')}>{t.deleted ? chatText.deleted : titleOf(t.body, 90)}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        <span className="font-mono font-semibold">{t.course_code}</span> · {t.reply_count} repl{t.reply_count === 1 ? 'y' : 'ies'} · {timeAgo(t.last_reply_at ?? t.created_at)}
                      </p>
                    </div>
                    <ArrowUpRight size={16} className="shrink-0 text-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </Link>
                </motion.li>
              )
            })}
          </ul>
        </section>
      )}

      {mine.length > 0 && (
        <section>
          <SectionTitle>{chatText.home.mine}</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {mine.map((c, i) => (
              <Reveal key={c.code} delay={Math.min(i, 8) * 0.04}>
                <CourseTile
                  course={c}
                  stat={stats.get(c.code)}
                  students={sizes.get(c.code)}
                  unread={threads.some((t) => t.course_code === c.code && isUnread(t, seen))}
                  liveUnread={rooms.unread(c.code)}
                  lastMessage={rooms.rooms.get(c.code)}
                />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <SectionTitle className="mb-0">{chatText.home.all}</SectionTitle>
          <div className="relative w-full sm:w-64">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={chatText.home.search} className="pl-10" aria-label={chatText.home.search} />
          </div>
        </div>
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
          {others.map((c) => {
            const s = stats.get(c.code)
            const n = sizes.get(c.code)
            return (
              <li key={c.code}>
                <Link to={`/chat/${c.code}`} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-brand-50/60">
                  <span className="w-20 shrink-0 font-mono text-xs font-semibold text-muted">{c.code}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold transition-transform duration-200 group-hover:translate-x-0.5">{c.title}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {[n ? chatText.home.students(n) : '', s ? `${s.posts} post${s.posts === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}
                  </span>
                </Link>
              </li>
            )
          })}
          {others.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No course matches.</li>}
        </ul>
      </section>
    </div>
  )
}

function SectionTitle({ children, className }: { children: string; className?: string }) {
  return <h2 className={cn('mb-3 text-xs font-bold tracking-[0.14em] text-muted uppercase', className)}>{children}</h2>
}

function CourseTile({
  course,
  stat,
  students,
  unread,
  liveUnread,
  lastMessage,
}: {
  course: CodedCourse
  stat?: { posts: number; last: string }
  students?: number
  unread: boolean
  liveUnread: boolean
  lastMessage?: string
}) {
  return (
    <div className="group relative flex h-full flex-col rounded-3xl border border-line bg-surface p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift">
      {/* the whole tile opens the course's Questions; the live link sits on top of it */}
      <Link to={`/chat/${course.code}`} className="absolute inset-0 rounded-3xl" aria-label={`${course.title} questions`} />
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-semibold text-muted">{course.code}</span>
        <span className="flex items-center gap-2">
          {students ? (
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700"
            >
              <Users size={11} />
              {chatText.home.students(students)}
            </motion.span>
          ) : null}
          {unread && <span className="size-2 rounded-full bg-brand-500" aria-label="New replies" />}
        </span>
      </div>
      <p className="mt-1 font-display text-xl leading-tight">{course.title}</p>
      <div className="mt-6 flex items-center justify-between gap-3 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <MessageCircle size={13} className="transition-transform duration-300 group-hover:-rotate-12" />
          {stat ? `${stat.posts} question${stat.posts === 1 ? '' : 's'}` : chatText.home.quiet}
        </span>
        <Link
          to={`/chat/${course.code}/live`}
          className={cn(
            'relative z-10 flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold transition-colors hover:bg-brand-50 hover:text-ink',
            liveUnread && 'text-brand-700',
          )}
        >
          {liveUnread && <span className="size-1.5 rounded-full bg-brand-500" />}
          <MessagesSquare size={13} />
          {lastMessage ? `Live · ${timeAgo(lastMessage)}` : 'Live'}
        </Link>
      </div>
    </div>
  )
}
