import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Check, Flag, RotateCcw, Trash2 } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { chatText } from '../../data/chat'
import { useSync } from '../../lib/sync'
import { showToast } from '../../lib/toast'
import { deleteMessage, deletePost, deleteReply, listReports, restore, type ChatMessage, type ChatPost, type ChatReply, type ReportRow } from './api'
import { useAdmin } from './admin'
import { ChatGate } from './ChatGate'
import { timeAgo } from './logic'
import { ease, PhotoGrid } from './parts'

interface Group {
  key: string
  post?: ChatPost
  reply?: ChatReply
  message?: ChatMessage
  reasons: { reason: string | null; at: string }[]
}

/** Admin only: everything students reported, grouped per post or reply, with Remove and Show again. */
export function ReportedPage() {
  const { admin } = useAdmin()
  const { userId } = useSync()
  if (!userId) return <Navigate to="/chat" replace />
  if (!admin) return <EmptyState icon={<Flag size={22} />} title="Only for the admin" />
  return (
    <>
      <Link to="/chat" className="group mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" /> {chatText.title}
      </Link>
      <PageHeader eyebrow="Chat" title={chatText.reported.title} />
      <ChatGate>
        <Queue />
      </ChatGate>
    </>
  )
}

function Queue() {
  const [groups, setGroups] = useState<Group[]>()
  const [failed, setFailed] = useState(false)

  const load = () => {
    setFailed(false)
    listReports()
      .then((rows) => setGroups(group(rows)))
      .catch(() => setFailed(true))
  }
  useEffect(load, [])

  const done = (key: string, msg: string) => {
    setGroups((gs) => gs?.filter((g) => g.key !== key))
    showToast(msg)
  }
  const keep = async (g: Group) => {
    try {
      await restore(g.post ? { post: g.post.id } : g.reply ? { reply: g.reply.id } : { message: g.message!.id })
      done(g.key, 'Kept, and its reports cleared')
    } catch {
      showToast(chatText.failed)
    }
  }
  const remove = async (g: Group) => {
    try {
      if (g.post) await deletePost(g.post.id)
      else if (g.reply) await deleteReply(g.reply.id)
      else await deleteMessage(g.message!.id)
      done(g.key, 'Removed')
    } catch {
      showToast(chatText.failed)
    }
  }

  if (failed)
    return (
      <EmptyState
        icon={<Flag size={22} />}
        title="Couldn’t load"
        hint={chatText.failed}
        action={
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        }
      />
    )
  if (!groups) return <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-brand-50" />)}</div>
  if (!groups.length) return <EmptyState icon={<Check size={22} />} title="All clear" hint={chatText.reported.empty} />

  return (
    <ul className="mx-auto max-w-2xl space-y-4">
      <AnimatePresence initial={false}>
        {groups.map((g) => {
          const item = g.post ?? g.reply ?? g.message!
          const hidden = item.hidden
          return (
            <motion.li key={g.key} layout exit={{ opacity: 0, x: 40, transition: { duration: 0.25, ease } }} className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
              <p className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="font-bold tracking-[0.14em] uppercase">{g.post ? 'Question' : g.reply ? 'Reply' : 'Live message'}</span>
                {(g.post ?? g.message) && <span className="font-mono font-semibold">{(g.post ?? g.message)!.course_code}</span>}
                <span>by {item.author_name ?? chatText.anonymous}</span>
                <span>· {timeAgo(item.created_at)}</span>
                {hidden && <span className="rounded-md bg-ink px-1.5 py-0.5 font-bold text-paper">{chatText.hidden}</span>}
              </p>
              <p className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">{g.post?.deleted ? chatText.deleted : item.body}</p>
              <PhotoGrid names={item.photos} className="mt-3 max-w-sm" />
              <ul className="mt-4 space-y-1 rounded-2xl bg-brand-50 px-4 py-3 text-xs">
                <li className="font-bold">
                  {g.reasons.length} report{g.reasons.length === 1 ? '' : 's'}
                </li>
                {g.reasons.filter((r) => r.reason).map((r, i) => (
                  <li key={i} className="text-muted">
                    “{r.reason}” · {timeAgo(r.at)}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                {g.message && (
                  <Link to={`/chat/${g.message.course_code}/live`} className="mr-auto self-center text-sm font-semibold text-brand-700 hover:text-ink">
                    Open room
                  </Link>
                )}
                {g.post && (
                  <Link to={`/chat/post/${g.post.id}`} className="mr-auto self-center text-sm font-semibold text-brand-700 hover:text-ink">
                    Open thread
                  </Link>
                )}
                <Button size="sm" variant="secondary" icon={<RotateCcw size={14} />} onClick={() => keep(g)}>
                  {hidden ? chatText.menu.restore : 'Keep it'}
                </Button>
                <Button size="sm" icon={<Trash2 size={14} />} onClick={() => remove(g)}>
                  {chatText.menu.remove}
                </Button>
              </div>
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ul>
  )
}

function group(rows: ReportRow[]): Group[] {
  const map = new Map<string, Group>()
  for (const r of rows) {
    const key = r.post_id ? `p:${r.post_id}` : r.reply_id ? `r:${r.reply_id}` : `m:${r.message_id}`
    const g = map.get(key) ?? { key, post: r.chat_posts ?? undefined, reply: r.chat_replies ?? undefined, message: r.chat_messages ?? undefined, reasons: [] }
    g.reasons.push({ reason: r.reason, at: r.created_at })
    map.set(key, g)
  }
  // removed posts and replies are already dealt with
  return [...map.values()].filter((g) => (g.post && !g.post.deleted) || g.reply || g.message)
}
