import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, EyeOff, Flag, Pencil, RotateCcw, Send, Trash2, UserSearch } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../components/ui/cn'
import { chatRules, chatText } from '../../data/chat'
import { supabase } from '../../lib/supabase'
import { showToast } from '../../lib/toast'
import { useProfile } from '../profile/store'
import { createReply, deletePost, deleteReply, editReply, getPost, listReplies, mine, restore, whoWrote, type ChatPost, type ChatReply } from './api'
import { useAdmin } from './admin'
import { ChatGate, useChatReady } from './ChatGate'
import { Byline, Confirm, ItemMenu, McqPractice, PhotoGrid, PhotoPicker, ReportSheet, RevealAnswer, ease, type MenuAction } from './parts'
import { PostComposer } from './PostComposer'
import { removePhotos, uploadPhotos } from './photos'
import { markSeen, refreshThreads } from './unread'

/** A post and its replies, live while it's open. */
export function ThreadPage() {
  return (
    <ChatGate>
      <Thread />
    </ChatGate>
  )
}

type Pending = { kind: 'delete-post' } | { kind: 'delete-reply'; reply: ChatReply } | { kind: 'remove-post' } | { kind: 'remove-reply'; reply: ChatReply }

function Thread() {
  const { postId = '' } = useParams()
  const navigate = useNavigate()
  const { userId } = useChatReady()
  const { admin } = useAdmin()
  const [post, setPost] = useState<ChatPost | null>()
  const [replies, setReplies] = useState<ChatReply[]>([])
  const [own, setOwn] = useState<{ posts: Set<string>; replies: Set<string> }>({ posts: new Set(), replies: new Set() })
  const [failed, setFailed] = useState(false)
  const [editingPost, setEditingPost] = useState(false)
  const [editingReply, setEditingReply] = useState<ChatReply>()
  const [reporting, setReporting] = useState<{ post_id: string } | { reply_id: string }>()
  const [pending, setPending] = useState<Pending>()
  const [who, setWho] = useState<{ name?: string; email?: string } | null>()
  const bottom = useRef<HTMLDivElement>(null)

  const load = async () => {
    setFailed(false)
    try {
      const [p, r] = await Promise.all([getPost(postId), listReplies(postId)])
      setPost(p)
      setReplies(r)
      if (p && userId) setOwn(await mine(userId, [p.id], r.map((x) => x.id)))
      markSeen(postId)
    } catch {
      setFailed(true)
    }
  }
  useEffect(() => {
    setPost(undefined)
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId])

  // new replies, edits and removals from classmates appear as they happen
  useEffect(() => {
    if (!supabase) return
    const channel = supabase
      .channel(`chat:${postId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_replies', filter: `post_id=eq.${postId}` }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = (payload.old as { id?: string }).id
          setReplies((rs) => rs.filter((r) => r.id !== id))
          return
        }
        const row = payload.new as ChatReply
        if (row.hidden && !admin) {
          setReplies((rs) => rs.filter((r) => r.id !== row.id))
          return
        }
        setReplies((rs) => (rs.some((r) => r.id === row.id) ? rs.map((r) => (r.id === row.id ? row : r)) : [...rs, row]))
        if (payload.eventType === 'INSERT') markSeen(postId, row.created_at)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_posts', filter: `id=eq.${postId}` }, (payload) => setPost(payload.new as ChatPost))
      .subscribe()
    return () => {
      channel.unsubscribe()
    }
  }, [postId, admin])

  if (failed)
    return (
      <EmptyState
        icon={<EyeOff size={22} />}
        title="Couldn’t load"
        hint={chatText.failed}
        action={
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        }
      />
    )
  if (post === undefined) return <div className="mx-auto h-64 max-w-2xl animate-pulse rounded-3xl bg-brand-50" />
  if (post === null) return <EmptyState icon={<EyeOff size={22} />} title="Not available" hint="This post was removed, or hidden after reports." action={<Link to="/chat" className="text-sm font-semibold text-brand-700">Back to Chat</Link>} />

  const postMine = own.posts.has(post.id)

  const run = async () => {
    const p = pending
    setPending(undefined)
    if (!p) return
    try {
      if (p.kind === 'delete-post' || p.kind === 'remove-post') {
        if (p.kind === 'delete-post') await removePhotos(post.photos)
        await deletePost(post.id)
        showToast(p.kind === 'delete-post' ? 'Post deleted' : 'Post removed')
        if (post.reply_count === 0) return navigate(`/chat/${post.course_code}`, { replace: true })
        setPost({ ...post, deleted: true, body: '', photos: [], options: null, correct: null, answer: null, author_name: null })
      } else {
        if (p.kind === 'delete-reply') await removePhotos(p.reply.photos)
        await deleteReply(p.reply.id)
        setReplies((rs) => rs.filter((r) => r.id !== p.reply.id))
        showToast(p.kind === 'delete-reply' ? 'Reply deleted' : 'Reply removed')
      }
      refreshThreads()
    } catch {
      showToast(chatText.failed)
    }
  }

  const doRestore = async (target: { post?: string; reply?: string }) => {
    try {
      await restore(target)
      showToast('Visible again')
      load()
    } catch {
      showToast(chatText.failed)
    }
  }
  const showWho = async (target: { post?: string; reply?: string }) => {
    try {
      setWho((await whoWrote(target)) ?? {})
    } catch {
      showToast(chatText.failed)
    }
  }

  const actionsFor = (target: { post?: ChatPost; reply?: ChatReply }): MenuAction[] => {
    const isMine = target.post ? postMine : own.replies.has(target.reply!.id)
    const hidden = target.post ? target.post.hidden : target.reply!.hidden
    const ref = target.post ? { post: target.post.id } : { reply: target.reply!.id }
    const out: MenuAction[] = []
    if (isMine) {
      out.push({ label: chatText.menu.edit, icon: <Pencil size={15} />, onSelect: () => (target.post ? setEditingPost(true) : setEditingReply(target.reply)) })
      out.push({ label: chatText.menu.delete, icon: <Trash2 size={15} />, onSelect: () => setPending(target.post ? { kind: 'delete-post' } : { kind: 'delete-reply', reply: target.reply! }) })
    } else {
      out.push({ label: chatText.menu.report, icon: <Flag size={15} />, onSelect: () => setReporting(target.post ? { post_id: target.post.id } : { reply_id: target.reply!.id }) })
    }
    if (admin) {
      if (hidden) out.push({ label: chatText.menu.restore, icon: <RotateCcw size={15} />, onSelect: () => doRestore(ref) })
      if (!isMine) out.push({ label: chatText.menu.remove, icon: <Trash2 size={15} />, onSelect: () => setPending(target.post ? { kind: 'remove-post' } : { kind: 'remove-reply', reply: target.reply! }) })
      out.push({ label: chatText.menu.who, icon: <UserSearch size={15} />, onSelect: () => showWho(ref) })
    }
    return out
  }

  const exam = post.kind === 'exam'
  return (
    <div className="mx-auto max-w-2xl pb-40 lg:pb-32">
      <Link to={`/chat/${post.course_code}`} className="group mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" />
        <span className="font-mono">{post.course_code}</span> · {post.course_name}
      </Link>

      <motion.article initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease }} className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="mb-2 flex flex-wrap items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase">
              <span className={cn(exam ? 'text-brand-700' : 'text-muted')}>{exam ? chatText.kinds.exam : chatText.kinds.question}</span>
              {post.hidden && <span className="rounded-md bg-ink px-1.5 py-0.5 tracking-normal text-paper normal-case">{chatText.hidden}</span>}
            </p>
            {post.deleted ? <p className="text-muted italic">{chatText.deleted}</p> : <Byline name={post.author_name} mine={postMine} at={post.created_at} edited={!!post.edited_at} />}
          </div>
          {!post.deleted && <ItemMenu actions={actionsFor({ post })} />}
        </div>
        {!post.deleted && (
          <>
            <p className="mt-4 text-lg leading-relaxed whitespace-pre-line sm:text-xl">{post.body}</p>
            <PhotoGrid names={post.photos} className="mt-4" />
            {exam && post.options && post.correct !== null && <McqPractice options={post.options} correct={post.correct} answer={post.answer} />}
            {exam && !post.options && post.answer && <RevealAnswer answer={post.answer} />}
          </>
        )}
      </motion.article>

      <h2 className="mt-8 mb-3 text-xs font-bold tracking-[0.14em] text-muted uppercase">
        {replies.length ? `${replies.length} repl${replies.length === 1 ? 'y' : 'ies'}` : 'Replies'}
      </h2>
      {replies.length === 0 && !post.deleted && <p className="rounded-2xl border border-dashed border-brand-200 px-5 py-8 text-center text-sm text-muted">{chatText.reply.empty}</p>}
      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {replies.map((r) => (
            <motion.li
              key={r.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3, ease }}
              className={cn('rounded-2xl border bg-surface px-5 py-4', own.replies.has(r.id) ? 'border-brand-200' : 'border-line')}
            >
              <div className="flex items-start justify-between gap-3">
                <Byline name={r.author_name} mine={own.replies.has(r.id)} at={r.created_at} edited={!!r.edited_at} />
                <div className="flex items-center gap-1">
                  {r.hidden && <span className="rounded-md bg-ink px-1.5 py-0.5 text-[10px] font-bold text-paper">{chatText.hidden}</span>}
                  <ItemMenu actions={actionsFor({ reply: r })} />
                </div>
              </div>
              {r.body && <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line">{r.body}</p>}
              <PhotoGrid names={r.photos} className="mt-3 max-w-md" />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <div ref={bottom} />

      {post.deleted ? (
        <p className="mt-6 text-center text-sm text-muted">{chatText.reply.closed}</p>
      ) : (
        <ReplyBox
          postId={post.id}
          onSent={(r) => {
            setReplies((rs) => (rs.some((x) => x.id === r.id) ? rs : [...rs, r]))
            setOwn((o) => ({ ...o, replies: new Set([...o.replies, r.id]) }))
            markSeen(post.id, r.created_at)
            refreshThreads()
            setTimeout(() => bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50)
          }}
        />
      )}

      <PostComposer open={editingPost} onClose={() => setEditingPost(false)} code={post.course_code} courseName={post.course_name} post={post} onSaved={() => load()} />
      <ReplyEditSheet reply={editingReply} onClose={() => setEditingReply(undefined)} onSaved={(r) => setReplies((rs) => rs.map((x) => (x.id === r.id ? r : x)))} />
      <ReportSheet target={reporting} onClose={() => setReporting(undefined)} />
      <Confirm
        open={!!pending}
        onClose={() => setPending(undefined)}
        onYes={run}
        title={pending?.kind.endsWith('post') ? 'Delete this post?' : 'Delete this reply?'}
        text={
          pending?.kind.endsWith('post')
            ? post.reply_count > 0
              ? 'Its text and photos are erased. The replies stay, under “[deleted]”.'
              : 'It’s erased for everyone.'
            : 'It’s erased for everyone.'
        }
        yes={pending?.kind.startsWith('remove') ? chatText.menu.remove : chatText.menu.delete}
      />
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
    </div>
  )
}

/** The reply box pinned to the bottom of a thread. */
function ReplyBox({ postId, onSent }: { postId: string; onSent: (r: ChatReply) => void }) {
  const [profile] = useProfile()
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [anonymous, setAnonymous] = useState(false)
  const [busy, setBusy] = useState(false)
  const name = profile.name.trim()
  const canSend = (text.trim() || files.length > 0) && !busy

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!canSend) return
    setBusy(true)
    const up = await uploadPhotos(files)
    if (up.error) {
      await removePhotos(up.names)
      setBusy(false)
      return showToast(up.error)
    }
    try {
      const r = await createReply(postId, text.trim().slice(0, chatRules.maxBody), up.names, anonymous || !name ? null : name.slice(0, 60))
      setText('')
      setFiles([])
      onSent(r)
    } catch {
      await removePhotos(up.names)
      showToast(chatText.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={send}
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-line bg-paper/95 px-4 pt-3 pb-3 lg:bottom-0 lg:left-64"
    >
      <div className="mx-auto max-w-2xl">
        <PhotoPicker kept={[]} onKept={() => {}} files={files} onFiles={setFiles} hideButton />
        <div className="flex items-end gap-2">
          <PhotoPicker kept={[]} onKept={() => {}} files={[]} onFiles={(f) => setFiles((cur) => [...cur, ...f].slice(0, chatRules.maxPhotos))} compact />
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send()
            }}
            placeholder={chatText.reply.placeholder}
            rows={1}
            maxLength={chatRules.maxBody}
            className="max-h-40 min-h-11 flex-1 resize-none py-2.5"
            aria-label={chatText.reply.placeholder}
          />
          <Button type="submit" disabled={!canSend} icon={<Send size={16} />} className="h-11" aria-label={chatText.reply.send}>
            <span className="hidden sm:inline">{chatText.reply.send}</span>
          </Button>
        </div>
        <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="size-3.5 accent-brand-500" />
          Reply anonymously
        </label>
      </div>
    </form>
  )
}

function ReplyEditSheet({ reply, onClose, onSaved }: { reply?: ChatReply; onClose: () => void; onSaved: (r: ChatReply) => void }) {
  const [text, setText] = useState('')
  const [kept, setKept] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!reply) return
    setText(reply.body)
    setKept(reply.photos)
  }, [reply])
  const save = async () => {
    if (!reply || (!text.trim() && !kept.length)) return
    setBusy(true)
    try {
      await editReply(reply.id, text.trim(), kept)
      await removePhotos(reply.photos.filter((p) => !kept.includes(p)))
      onSaved({ ...reply, body: text.trim(), photos: kept, edited_at: new Date().toISOString() })
      onClose()
    } catch {
      showToast(chatText.failed)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={!!reply} onClose={onClose} title="Edit reply">
      <div className="space-y-4">
        <Textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={chatRules.maxBody} className="min-h-28" />
        {kept.length > 0 && <PhotoPicker kept={kept} onKept={setKept} files={[]} onFiles={() => {}} hideButton />}
        <Button className="w-full" onClick={save} disabled={busy || (!text.trim() && !kept.length)}>
          Save
        </Button>
      </div>
    </Modal>
  )
}
