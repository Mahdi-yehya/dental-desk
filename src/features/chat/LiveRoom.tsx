import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, Flag, MessagesSquare, RotateCcw, Send, Trash2, UserRound } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Textarea } from '../../components/ui/Field'
import { cn } from '../../components/ui/cn'
import { chatRules, chatText } from '../../data/chat'
import { usePersistentState } from '../../hooks/usePersistentState'
import { getValue, setValue } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { useSync } from '../../lib/sync'
import { showToast } from '../../lib/toast'
import { useProfile } from '../profile/store'
import { deleteMessage, listMessages, restore, roomStats, sendMessage, type ChatMessage, type ReportTarget } from './api'
import { useAdmin } from './admin'
import { MutedNotice, refreshMute, useMyMute } from './mute'
import { clock, groupMessages, roomUnread } from './logic'
import { Confirm, ItemMenu, PhotoGrid, PhotoPicker, ReportSheet, ease, type MenuAction } from './parts'
import { removePhotos, uploadPhotos } from './photos'

/* ---------- which rooms have new messages ---------- */

/** course code → when the student last looked at that room (synced with the account) */
const SEEN = 'chatRoomsSeen'
let latest = new Map<string, string>()
const listeners = new Set<() => void>()
let loadedFor: string | undefined

export async function refreshRooms() {
  try {
    latest = await roomStats()
    listeners.forEach((l) => l())
  } catch {
    // offline: keep what we have
  }
}

function markRoomSeen(code: string, at = new Date().toISOString()) {
  const seen = getValue<Record<string, string>>(SEEN, {})
  if (seen[code] && Date.parse(seen[code]) >= Date.parse(at)) return
  setValue(SEEN, { ...seen, [code]: at })
}

/** When each room last had a message, and when the student last looked. */
export function useRooms() {
  const { userId } = useSync()
  const [seen] = usePersistentState<Record<string, string>>(SEEN, {})
  useEffect(() => {
    if (!userId || loadedFor === userId) return
    loadedFor = userId
    refreshRooms()
    const onShow = () => document.visibilityState === 'visible' && refreshRooms()
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [userId])
  const rooms = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => latest,
  )
  return { rooms, seen, unread: (code: string) => roomUnread(rooms.get(code), seen[code]) }
}

export function useRoomUnread(code: string) {
  return useRooms().unread(code)
}

/* ---------- the room ---------- */

/** A course's live chat: messages appear for everyone as they're sent. */
export function LiveRoom({ code }: { code: string }) {
  const { userId } = useSync()
  const { admin } = useAdmin()
  const [profile] = useProfile()
  const mute = useMyMute()
  const [messages, setMessages] = useState<ChatMessage[]>()
  const [failed, setFailed] = useState(false)
  const [earlier, setEarlier] = useState(false)
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const [newBelow, setNewBelow] = useState(0)
  const [reporting, setReporting] = useState<ReportTarget>()
  const [deleting, setDeleting] = useState<ChatMessage>()
  const bottom = useRef<HTMLDivElement>(null)
  const keepOffset = useRef<number | null>(null)

  const nearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160
  const toBottom = (smooth = true) => bottom.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' })

  const load = useCallback(() => {
    setFailed(false)
    listMessages(code)
      .then((list) => {
        setMessages(list)
        setEarlier(list.length === chatRules.messagePage)
        markRoomSeen(code)
        requestAnimationFrame(() => toBottom(false))
      })
      .catch(() => setFailed(true))
  }, [code])
  useEffect(load, [load])

  // live: new messages, removals, and the admin hiding or showing one
  useEffect(() => {
    if (!supabase) return
    const channel = supabase
      .channel(`room:${code}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages', filter: `course_code=eq.${code}` }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = (payload.old as { id?: string }).id
          setMessages((ms) => ms?.filter((m) => m.id !== id))
          return
        }
        const row = payload.new as ChatMessage
        if (row.hidden && !admin && row.owner_id !== userId) {
          setMessages((ms) => ms?.filter((m) => m.id !== row.id))
          return
        }
        const atBottom = nearBottom()
        setMessages((ms) => (!ms ? ms : ms.some((m) => m.id === row.id) ? ms.map((m) => (m.id === row.id ? row : m)) : [...ms, row]))
        if (payload.eventType === 'INSERT') {
          if (document.visibilityState === 'visible') markRoomSeen(code, row.created_at)
          if (row.owner_id === userId || atBottom) requestAnimationFrame(() => toBottom())
          else setNewBelow((n) => n + 1)
        }
      })
      .subscribe()
    return () => {
      channel.unsubscribe()
    }
  }, [code, admin, userId])

  // the "new messages" pill goes away once you scroll down
  useEffect(() => {
    if (!newBelow) return
    const onScroll = () => nearBottom() && setNewBelow(0)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [newBelow])

  // loading earlier messages keeps your place instead of jumping
  useLayoutEffect(() => {
    if (keepOffset.current === null) return
    window.scrollTo({ top: document.documentElement.scrollHeight - keepOffset.current })
    keepOffset.current = null
  }, [messages])

  const loadEarlier = async () => {
    if (!messages?.length) return
    setLoadingEarlier(true)
    try {
      const older = await listMessages(code, messages[0].created_at)
      keepOffset.current = document.documentElement.scrollHeight - window.scrollY
      setMessages((ms) => [...older, ...(ms ?? [])])
      setEarlier(older.length === chatRules.messagePage)
    } catch {
      showToast(chatText.failed)
    } finally {
      setLoadingEarlier(false)
    }
  }

  const remove = async (m: ChatMessage) => {
    try {
      if (m.owner_id === userId) await removePhotos(m.photos)
      await deleteMessage(m.id)
      setMessages((ms) => ms?.filter((x) => x.id !== m.id))
    } catch {
      showToast(chatText.failed)
    }
  }

  const actionsFor = (m: ChatMessage): MenuAction[] => {
    const mine = m.owner_id === userId
    const out: MenuAction[] = []
    if (mine) out.push({ label: chatText.menu.delete, icon: <Trash2 size={15} />, onSelect: () => setDeleting(m) })
    else out.push({ label: chatText.menu.report, icon: <Flag size={15} />, onSelect: () => setReporting({ message_id: m.id }) })
    if (admin && !mine) out.push({ label: chatText.menu.remove, icon: <Trash2 size={15} />, onSelect: () => setDeleting(m) })
    if (admin && m.hidden)
      out.push({
        label: chatText.menu.restore,
        icon: <RotateCcw size={15} />,
        onSelect: () =>
          restore({ message: m.id })
            .then(() => setMessages((ms) => ms?.map((x) => (x.id === m.id ? { ...x, hidden: false } : x))))
            .catch(() => showToast(chatText.failed)),
      })
    return out
  }

  if (failed)
    return (
      <EmptyState
        icon={<MessagesSquare size={22} />}
        title="Couldn’t load"
        hint={chatText.failed}
        action={
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        }
      />
    )
  if (!messages) return <div className="mx-auto h-72 max-w-2xl animate-pulse rounded-3xl bg-brand-50" />

  const meta = groupMessages(messages)
  return (
    <div className="mx-auto max-w-2xl pb-2 lg:pb-12">
      {earlier && (
        <div className="mb-4 text-center">
          <Button variant="ghost" size="sm" onClick={loadEarlier} disabled={loadingEarlier}>
            {loadingEarlier ? 'Loading…' : chatText.live.earlier}
          </Button>
        </div>
      )}
      {messages.length === 0 && <p className="rounded-2xl border border-dashed border-brand-200 px-5 py-12 text-center text-sm text-muted">{chatText.live.empty}</p>}

      <ol className="space-y-0.5">
        <AnimatePresence initial={false}>
          {messages.map((m, i) => {
            const mine = m.owner_id === userId
            const { first, day } = meta[i]
            return (
              <motion.li
                key={m.id}
                layout="position"
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                transition={{ duration: 0.25, ease }}
              >
                {day && (
                  <p className="my-4 text-center text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
                    <span className="rounded-full bg-brand-50 px-3 py-1">{day}</span>
                  </p>
                )}
                <div className={cn('group flex items-end gap-1', mine ? 'flex-row-reverse' : 'flex-row', first && 'mt-3')}>
                  <div className={cn('flex max-w-[82%] flex-col sm:max-w-[70%]', mine ? 'items-end' : 'items-start')}>
                    {first && (
                      <p className={cn('mb-1 px-1 text-xs text-muted', mine && 'text-right')}>
                        {!mine && <span className="font-semibold text-ink/80">{m.author_name} </span>}
                        {clock(m.created_at)}
                      </p>
                    )}
                    <div
                      title={clock(m.created_at)}
                      className={cn(
                        'overflow-hidden rounded-2xl text-sm leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]',
                        mine ? 'bg-brand-500 text-on-brand' : 'border border-line bg-surface',
                        m.photos.length ? 'p-1' : 'px-3.5 py-2',
                        m.hidden && 'opacity-60',
                      )}
                    >
                      {m.photos.length > 0 && <PhotoGrid names={m.photos} className="w-60 max-w-full sm:w-72" />}
                      {m.body && <p className={cn(m.photos.length > 0 && 'px-2.5 pt-1.5 pb-1')}>{m.body}</p>}
                    </div>
                    {m.hidden && <p className="mt-0.5 px-1 text-[11px] font-semibold text-muted">{chatText.hidden}</p>}
                  </div>
                  <div className="opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <ItemMenu actions={actionsFor(m)} label="Message options" align={mine ? 'right' : 'left'} />
                  </div>
                </div>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ol>
      <div ref={bottom} className="h-px" />

      <AnimatePresence>
        {newBelow > 0 && (
          <motion.button
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            onClick={() => {
              setNewBelow(0)
              toBottom()
            }}
            className="fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom))] left-1/2 z-30 flex -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-paper shadow-lift lg:bottom-28 lg:left-[calc(50%+8rem)]"
          >
            <ArrowDown size={14} /> {newBelow} {chatText.live.newBelow.toLowerCase()}
          </motion.button>
        )}
      </AnimatePresence>

      {mute ? (
        <MutedNotice mute={mute} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:left-64 lg:pb-3" />
      ) : profile.name.trim() ? (
        <MessageBox
          code={code}
          onSent={(m) => {
            setMessages((ms) => (ms?.some((x) => x.id === m.id) ? ms : [...(ms ?? []), m]))
            markRoomSeen(code, m.created_at)
            requestAnimationFrame(() => toBottom())
          }}
        />
      ) : (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:left-64 lg:pb-4">
          <p className="mx-auto flex max-w-2xl items-center justify-between gap-3 text-sm text-muted">
            <span className="flex items-center gap-2">
              <UserRound size={16} /> {chatText.live.noName}
            </span>
            <Link to="/settings" className="shrink-0 font-semibold text-brand-700 hover:text-ink">
              Settings
            </Link>
          </p>
        </div>
      )}

      <ReportSheet target={reporting} onClose={() => setReporting(undefined)} />
      <Confirm
        open={!!deleting}
        onClose={() => setDeleting(undefined)}
        onYes={() => deleting && remove(deleting)}
        title={deleting?.owner_id === userId ? 'Delete this message?' : 'Remove this message?'}
        text="It’s erased for everyone."
        yes={deleting?.owner_id === userId ? chatText.menu.delete : chatText.menu.remove}
      />
    </div>
  )
}

/** The message box pinned to the bottom of the room. Enter sends; Shift+Enter starts a new line. */
function MessageBox({ code, onSent }: { code: string; onSent: (m: ChatMessage) => void }) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const canSend = (text.trim() || files.length > 0) && !busy

  // the box grows with the message, up to a few lines
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [text])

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
      const m = await sendMessage(code, text.trim().slice(0, chatRules.maxMessage), up.names)
      setText('')
      setFiles([])
      onSent(m)
      box.current?.focus()
    } catch (err) {
      await removePhotos(up.names)
      const msg = (err as Error).message
      if (msg === 'muted') refreshMute()
      showToast(msg === 'no-name' ? chatText.live.noName : msg === 'slow' ? chatText.live.slow : msg === 'muted' ? 'You’re muted from Chat for now.' : chatText.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={send} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:left-64 lg:pb-3">
      <div className="mx-auto max-w-2xl">
        <PhotoPicker kept={[]} onKept={() => {}} files={files} onFiles={setFiles} hideButton />
        <div className="flex items-end gap-2">
          <PhotoPicker kept={[]} onKept={() => {}} files={[]} onFiles={(f) => setFiles((cur) => [...cur, ...f].slice(0, chatRules.maxPhotos))} compact />
          <Textarea
            ref={box}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send()
              }
            }}
            placeholder={chatText.live.placeholder}
            rows={1}
            maxLength={chatRules.maxMessage}
            className="max-h-40 min-h-11 flex-1 resize-none py-2.5"
            aria-label={chatText.live.placeholder}
          />
          <Button type="submit" disabled={!canSend} icon={<Send size={16} />} className="h-11" aria-label={chatText.reply.send}>
            <span className="hidden sm:inline">{chatText.reply.send}</span>
          </Button>
        </div>
        <p className="mt-1.5 text-[11px] text-muted">{chatText.live.names}</p>
      </div>
    </form>
  )
}
