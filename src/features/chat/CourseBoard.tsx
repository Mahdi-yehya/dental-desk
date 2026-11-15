import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Camera, MessageCircle, Plus, Search } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Field'
import { Tabs } from '../../components/ui/Tabs'
import { cn } from '../../components/ui/cn'
import { chatRules, chatText } from '../../data/chat'
import { useSemesters } from '../grades/store'
import { listPosts, type ChatPost } from './api'
import { ChatGate } from './ChatGate'
import { cleanCode, courseTitle, isCode } from './courses'
import { isUnread, timeAgo, titleOf } from './logic'
import { ease } from './parts'
import { PostComposer } from './PostComposer'
import { LiveRoom, useRoomUnread } from './LiveRoom'
import { useThreads } from './unread'
import { MutedNotice, useMyMute } from './mute'
import { InviteButton } from '../invite/InviteButton'

type View = 'questions' | 'live'

/** One course in Chat: its Questions board and its live room. */
export function CourseBoard({ view }: { view: View }) {
  const { code: raw = '' } = useParams()
  const navigate = useNavigate()
  const code = cleanCode(raw)
  const [semesters] = useSemesters()
  const liveUnread = useRoomUnread(code)
  if (!isCode(code)) return <Navigate to="/chat" replace />
  const name = courseTitle(code, semesters)

  return (
    <>
      <Link to="/chat" className="group mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" /> {chatText.title}
      </Link>
      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <p className="mb-2 font-mono text-xs font-bold tracking-wider text-brand-500">{code}</p>
        <h1 className="font-display text-4xl leading-none tracking-tight sm:text-5xl">{name}</h1>
      </motion.header>
      <div className="relative mb-6 inline-flex w-full sm:w-auto">
        <Tabs<View>
          value={view}
          onChange={(v) => navigate(v === 'live' ? `/chat/${code}/live` : `/chat/${code}`, { replace: true })}
          options={[
            { value: 'questions', label: chatText.tabs.questions },
            { value: 'live', label: chatText.tabs.live },
          ]}
          className="flex w-full sm:inline-flex sm:w-auto [&>button]:flex-1 sm:[&>button]:px-6"
        />
        {liveUnread && view !== 'live' && <span className="pointer-events-none absolute top-1.5 right-2 size-2 rounded-full bg-brand-500 ring-2 ring-brand-50" aria-label="New messages" />}
      </div>
      <ChatGate>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease }}>
            {view === 'live' ? <LiveRoom code={code} /> : <Board code={code} name={name} />}
          </motion.div>
        </AnimatePresence>
      </ChatGate>
    </>
  )
}

function Board({ code, name }: { code: string; name: string }) {
  const navigate = useNavigate()
  const mute = useMyMute()
  const { threads, seen } = useThreads()
  const [query, setQuery] = useState('')
  const [posts, setPosts] = useState<ChatPost[]>()
  const [failed, setFailed] = useState(false)
  const [more, setMore] = useState(false)
  const [asking, setAsking] = useState(false)
  const reqId = useRef(0)

  const load = (before?: string) => {
    const id = ++reqId.current
    setFailed(false)
    listPosts(code, { search: query, before })
      .then((list) => {
        if (id !== reqId.current) return
        setPosts((prev) => (before ? [...(prev ?? []), ...list] : list))
        setMore(list.length === chatRules.pageSize)
      })
      .catch(() => id === reqId.current && setFailed(true))
  }
  // a short pause while typing a search, so each letter doesn't hit the server
  useEffect(() => {
    const t = setTimeout(() => load(), query ? 300 : 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, query])

  const unreadIds = new Set(threads.filter((t) => isUnread(t, seen)).map((t) => t.post_id))

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={chatText.board.search} className="pl-10" aria-label={chatText.board.search} />
        </div>
        {!mute && (
          <Button icon={<Plus size={16} />} onClick={() => setAsking(true)}>
            {chatText.board.ask}
          </Button>
        )}
      </div>
      {mute && <MutedNotice mute={mute} className="mb-5" />}

      {failed ? (
        <EmptyState
          icon={<MessageCircle size={22} />}
          title="Couldn’t load"
          hint={chatText.failed}
          action={
            <Button variant="secondary" onClick={() => load()}>
              Try again
            </Button>
          }
        />
      ) : !posts ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-brand-50" />)}</div>
      ) : posts.length === 0 ? (
        query ? (
          <p className="py-12 text-center text-sm text-muted">{chatText.board.noMatch}</p>
        ) : (
          <EmptyState
            icon={<MessageCircle size={22} />}
            title={chatText.board.emptyTitle}
            hint={chatText.board.emptyHint}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {!mute && (
                  <Button icon={<Plus size={16} />} onClick={() => setAsking(true)}>
                    {chatText.board.ask}
                  </Button>
                )}
                <InviteButton variant="secondary" courseCode={code} label="Invite classmates" />
              </div>
            }
          />
        )
      ) : (
        <>
          <ul className="space-y-2">
            {posts.map((p, i) => (
              <motion.li key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease, delay: Math.min(i, 10) * 0.025 }}>
                <PostRow post={p} unread={unreadIds.has(p.id)} />
              </motion.li>
            ))}
          </ul>
          {more && (
            <div className="mt-6 text-center">
              <Button variant="secondary" onClick={() => load(posts[posts.length - 1].created_at)}>
                Older posts
              </Button>
            </div>
          )}
        </>
      )}

      <PostComposer open={asking} onClose={() => setAsking(false)} code={code} courseName={name} onSaved={(id) => navigate(`/chat/post/${id}`)} />
    </>
  )
}

function PostRow({ post, unread }: { post: ChatPost; unread: boolean }) {
  return (
    <Link
      to={`/chat/post/${post.id}`}
      className="group flex items-start gap-4 rounded-2xl border border-line bg-surface px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft"
    >
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-100">
        <MessageCircle size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm leading-snug [overflow-wrap:anywhere]', unread ? 'font-bold' : 'font-semibold', post.deleted && 'text-muted italic')}>{post.deleted ? chatText.deleted : titleOf(post.body)}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          <span>{post.deleted ? '' : (post.author_name ?? chatText.anonymous)}</span>
          <span>{timeAgo(post.last_reply_at ?? post.created_at)}</span>
          {post.photos.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Camera size={12} /> {post.photos.length}
            </span>
          )}
        </p>
      </div>
      <span className={cn('flex shrink-0 items-center gap-1.5 text-xs font-semibold tabular-nums', unread ? 'text-brand-700' : 'text-muted')}>
        {unread && <span className="size-2 rounded-full bg-brand-500" />}
        {post.reply_count}
        <MessageCircle size={13} />
      </span>
    </Link>
  )
}
