import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, Camera, FileQuestion, MessageCircle, Plus, Search } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Field'
import { Tabs } from '../../components/ui/Tabs'
import { cn } from '../../components/ui/cn'
import { chatRules, chatText } from '../../data/chat'
import { useSemesters } from '../grades/store'
import { listPosts, type ChatPost, type PostKind } from './api'
import { ChatGate } from './ChatGate'
import { cleanCode, courseTitle, isCode } from './courses'
import { isUnread, timeAgo, titleOf } from './logic'
import { ease } from './parts'
import { PostComposer } from './PostComposer'
import { useThreads } from './unread'

type Filter = 'all' | PostKind

/** One course's board: questions and past-exam questions, newest first. */
export function CourseBoard() {
  const { code: raw = '' } = useParams()
  const code = cleanCode(raw)
  const [semesters] = useSemesters()
  if (!isCode(code)) return <Navigate to="/chat" replace />
  const name = courseTitle(code, semesters)
  return (
    <>
      <Link to="/chat" className="group mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" /> {chatText.title}
      </Link>
      <ChatGate>
        <Board code={code} name={name} />
      </ChatGate>
    </>
  )
}

function Board({ code, name }: { code: string; name: string }) {
  const navigate = useNavigate()
  const { threads, seen } = useThreads()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [posts, setPosts] = useState<ChatPost[]>()
  const [failed, setFailed] = useState(false)
  const [more, setMore] = useState(false)
  const [asking, setAsking] = useState(false)
  const reqId = useRef(0)

  const load = (before?: string) => {
    const id = ++reqId.current
    setFailed(false)
    listPosts(code, { kind: filter === 'all' ? undefined : filter, search: query, before })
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
  }, [code, filter, query])

  const unreadIds = new Set(threads.filter((t) => isUnread(t, seen)).map((t) => t.post_id))

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <p className="mb-2 font-mono text-xs font-bold tracking-wider text-brand-500">{code}</p>
          <h1 className="font-display text-4xl leading-none tracking-tight sm:text-5xl">{name}</h1>
        </motion.div>
        <Button icon={<Plus size={16} />} onClick={() => setAsking(true)}>
          {chatText.board.ask}
        </Button>
      </header>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: chatText.board.filters.all },
            { value: 'question', label: chatText.board.filters.question },
            { value: 'exam', label: chatText.board.filters.exam },
          ]}
          className="flex w-full sm:inline-flex sm:w-auto [&>button]:flex-1"
        />
        <div className="relative sm:w-64">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={chatText.board.search} className="pl-10" aria-label={chatText.board.search} />
        </div>
      </div>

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
        query || filter !== 'all' ? (
          <p className="py-12 text-center text-sm text-muted">{chatText.board.noMatch}</p>
        ) : (
          <EmptyState
            icon={<MessageCircle size={22} />}
            title={chatText.board.emptyTitle}
            hint={chatText.board.emptyHint}
            action={
              <Button icon={<Plus size={16} />} onClick={() => setAsking(true)}>
                {chatText.board.ask}
              </Button>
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
  const exam = post.kind === 'exam'
  return (
    <Link
      to={`/chat/post/${post.id}`}
      className="group flex items-start gap-4 rounded-2xl border border-line bg-surface px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft"
    >
      <span className={cn('mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors', exam ? 'bg-brand-500 text-on-brand' : 'bg-brand-50 text-brand-600 group-hover:bg-brand-100')}>
        {exam ? <FileQuestion size={17} /> : <MessageCircle size={17} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm leading-snug', unread ? 'font-bold' : 'font-semibold', post.deleted && 'text-muted italic')}>{post.deleted ? chatText.deleted : titleOf(post.body)}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {exam && <span className="font-semibold text-brand-700">{post.options ? 'Past exam · MCQ' : chatText.kinds.exam}</span>}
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
