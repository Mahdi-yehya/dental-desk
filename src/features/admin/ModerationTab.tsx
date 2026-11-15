import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Camera, MessageCircle, MessagesSquare, Reply, Trash2, UserSearch, Volume2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Card, CardTitle } from '../../components/ui/Card'
import { Modal } from '../../components/ui/Modal'
import { adminText } from '../../data/admin'
import { chatText } from '../../data/chat'
import { supabase } from '../../lib/supabase'
import { showToast } from '../../lib/toast'
import { deleteMessage, deletePost, deleteReply, whoWrote } from '../chat/api'
import { timeAgo, titleOf } from '../chat/logic'
import { Confirm } from '../chat/parts'
import { ReportedQueue } from '../chat/ReportedQueue'
import { students, unmute, type Student } from './api'

interface Item {
  kind: 'question' | 'reply' | 'message'
  id: string
  /** where it lives: the thread, or the live room */
  to: string
  course_code: string
  body: string
  photos: number
  author: string | null
  at: string
}

/** The newest questions, replies and live messages from every course, newest first. */
async function latest(): Promise<Item[]> {
  if (!supabase) return []
  const [p, r, m] = await Promise.all([
    supabase.from('chat_posts').select('id, course_code, body, photos, author_name, created_at').eq('deleted', false).order('created_at', { ascending: false }).limit(20),
    supabase.from('chat_replies').select('id, post_id, body, photos, author_name, created_at, chat_posts(course_code)').order('created_at', { ascending: false }).limit(20),
    supabase.from('chat_messages').select('id, course_code, body, photos, author_name, created_at').order('created_at', { ascending: false }).limit(20),
  ])
  if (p.error || r.error || m.error) throw new Error('load')
  type Row = { id: string; body: string; photos: string[]; author_name: string | null; created_at: string; course_code?: string; post_id?: string; chat_posts?: { course_code: string } | { course_code: string }[] | null }
  const code = (x: Row) => x.course_code ?? (Array.isArray(x.chat_posts) ? x.chat_posts[0]?.course_code : x.chat_posts?.course_code) ?? ''
  const items: Item[] = [
    ...((p.data ?? []) as Row[]).map((x) => ({ kind: 'question' as const, id: x.id, to: `/chat/post/${x.id}`, course_code: code(x), body: x.body, photos: x.photos.length, author: x.author_name, at: x.created_at })),
    ...((r.data ?? []) as Row[]).map((x) => ({ kind: 'reply' as const, id: x.id, to: `/chat/post/${x.post_id}`, course_code: code(x), body: x.body, photos: x.photos.length, author: x.author_name, at: x.created_at })),
    ...((m.data ?? []) as Row[]).map((x) => ({ kind: 'message' as const, id: x.id, to: `/chat/${x.course_code}/live`, course_code: code(x), body: x.body, photos: x.photos.length, author: x.author_name, at: x.created_at })),
  ]
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40)
}

const icon = { question: MessageCircle, reply: Reply, message: MessagesSquare }
const kindLabel = { question: 'Question', reply: 'Reply', message: 'Live message' }

export function ModerationTab() {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section>
        <h2 className="mb-3 text-xs font-bold tracking-[0.14em] text-muted uppercase">{adminText.moderation.reported}</h2>
        <ReportedQueue />
      </section>
      <div className="space-y-6">
        <Latest />
        <Muted />
      </div>
    </div>
  )
}

function Latest() {
  const [items, setItems] = useState<Item[]>()
  const [removing, setRemoving] = useState<Item>()
  const [who, setWho] = useState<{ name?: string; email?: string } | null>()
  useEffect(() => {
    latest()
      .then(setItems)
      .catch(() => setItems([]))
  }, [])

  const remove = async (it: Item) => {
    try {
      if (it.kind === 'question') await deletePost(it.id)
      else if (it.kind === 'reply') await deleteReply(it.id)
      else await deleteMessage(it.id)
      setItems((all) => all?.filter((x) => x.id !== it.id))
      showToast('Removed')
    } catch {
      showToast(chatText.failed)
    }
  }
  const showWho = async (it: Item) => {
    try {
      setWho((await whoWrote(it.kind === 'question' ? { post: it.id } : { reply: it.id })) ?? {})
    } catch {
      showToast(chatText.failed)
    }
  }

  return (
    <Card>
      <CardTitle>{adminText.moderation.latest}</CardTitle>
      {!items ? (
        <div className="h-40 animate-pulse rounded-2xl bg-brand-50" />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">Nothing posted yet.</p>
      ) : (
        <ul className="-mx-2 max-h-[32rem] space-y-1 overflow-y-auto">
          <AnimatePresence initial={false}>
            {items.map((it) => {
              const Icon = icon[it.kind]
              return (
                <motion.li key={`${it.kind}:${it.id}`} layout exit={{ opacity: 0, x: 30 }} className="group flex items-start gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-brand-50/60">
                  <Icon size={15} className="mt-0.5 shrink-0 text-muted" />
                  <Link to={it.to} className="min-w-0 flex-1">
                    <p className="text-sm [overflow-wrap:anywhere]">{it.body ? titleOf(it.body, 120) : <span className="inline-flex items-center gap-1 text-muted"><Camera size={13} /> photo</span>}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {kindLabel[it.kind]} · <span className="font-mono font-semibold">{it.course_code}</span> · {it.author ?? chatText.anonymous} · {timeAgo(it.at)}
                      {it.photos > 0 && it.body && ` · ${it.photos} photo${it.photos === 1 ? '' : 's'}`}
                    </p>
                  </Link>
                  <div className="flex shrink-0 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    {it.kind !== 'message' && !it.author && (
                      <IconButton label="Who posted this?" onClick={() => showWho(it)} className="size-8">
                        <UserSearch size={14} />
                      </IconButton>
                    )}
                    <IconButton label="Remove" onClick={() => setRemoving(it)} className="size-8">
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
      <Confirm open={!!removing} onClose={() => setRemoving(undefined)} onYes={() => removing && remove(removing)} title="Remove this?" text="It’s removed for everyone." yes="Remove" />
      <Modal open={who !== undefined} onClose={() => setWho(undefined)} title="Posted by">
        {who && (who.name || who.email) ? (
          <div className="space-y-1">
            <p className="font-display text-2xl">{who.name || 'No name set'}</p>
            <p className="text-sm text-muted">{who.email}</p>
          </div>
        ) : (
          <p className="text-sm text-muted">This account no longer exists.</p>
        )}
      </Modal>
    </Card>
  )
}

function Muted() {
  const [rows, setRows] = useState<Student[]>()
  useEffect(() => {
    students('', 0, 200)
      .then((all) => setRows(all.filter((s) => s.muted)))
      .catch(() => setRows([]))
  }, [])
  const doUnmute = async (s: Student) => {
    try {
      await unmute(s.id)
      setRows((rs) => rs?.filter((r) => r.id !== s.id))
      showToast(`${s.name ?? s.email} can post again`)
    } catch {
      showToast('Couldn’t unmute. Try again.')
    }
  }
  return (
    <Card>
      <CardTitle>{adminText.moderation.muted}</CardTitle>
      {!rows ? (
        <div className="h-16 animate-pulse rounded-2xl bg-brand-50" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">{adminText.moderation.noneMuted}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((s) => (
            <li key={s.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{s.name ?? s.email}</p>
                <p className="truncate text-xs text-muted">
                  {s.muted_until ? `Until ${new Date(s.muted_until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Until unmuted'}
                  {s.mute_reason && ` · “${s.mute_reason}”`}
                </p>
              </div>
              <Button size="sm" variant="secondary" icon={<Volume2 size={14} />} onClick={() => doUnmute(s)}>
                Unmute
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
