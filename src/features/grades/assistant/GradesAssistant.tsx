import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { RotateCcw, Send, X } from 'lucide-react'
import { IconButton } from '../../../components/ui/Button'
import { cn } from '../../../components/ui/cn'
import { firstName, useProfile } from '../../profile/store'
import { usePersistentState } from '../../../hooks/usePersistentState'
import { uid } from '../../../lib/id'
import { useSubjects } from '../../settings/store'
import { useSemesters } from '../store'
import { greeting, initialState, respond, type ChatState, type Reply } from './engine'

interface ChatMessage extends Reply {
  id: string
  role: 'user' | 'assistant'
}

const hello = (name?: string): ChatMessage => ({ id: 'hello', role: 'assistant', ...greeting(name) })

export function GradesAssistant({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [semesters, setSemesters] = useSemesters()
  const [subjects] = useSubjects()
  const [profile] = useProfile()
  const name = firstName(profile) || undefined
  const [log, setLog] = usePersistentState<ChatMessage[]>('gradeChat', [])
  // the conversation's memory (what it's asking, what it can undo) survives reloads with the chat
  const [state, setState] = usePersistentState<ChatState>('gradeChatState', initialState)
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const messages = log.length ? log : [hello(name)]
  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant')

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => inputRef.current?.focus(), 300)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      clearTimeout(t)
    }
  }, [open, onClose])

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, typing, open])

  const send = (raw: string) => {
    const t = raw.trim()
    if (!t || typing) return
    const base = log.length ? log : [hello(name)]
    const userMsg: ChatMessage = { id: uid(), role: 'user', text: t }
    setLog([...base, userMsg].slice(-60))
    setText('')

    const r = respond(state, t, semesters, subjects)
    setState(r.state)
    if (r.semesters) setSemesters(r.semesters)

    // a short pause so replies read as a conversation, not a form
    setTyping(true)
    setTimeout(() => {
      setLog((l) => [...l, ...r.replies.map((x) => ({ ...x, id: uid(), role: 'assistant' as const }))].slice(-60))
      setTyping(false)
      inputRef.current?.focus()
    }, 380)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(text)
  }

  const clear = () => {
    setLog([])
    setState(initialState)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-scrim" onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-label="Grades assistant"
            className="absolute inset-0 flex flex-col bg-paper shadow-lift sm:inset-y-3 sm:right-3 sm:left-auto sm:w-[420px] sm:overflow-hidden sm:rounded-3xl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
          >
            <header className="flex items-center justify-between border-b border-line bg-surface px-5 py-4">
              <div>
                <p className="font-display text-xl leading-tight">Grades assistant</p>
                <p className="text-xs text-muted">Tell me marks, ask about your GPA</p>
              </div>
              <div className="flex items-center gap-1">
                <IconButton label="Clear chat" onClick={clear}>
                  <RotateCcw size={16} />
                </IconButton>
                <IconButton label="Close" onClick={onClose}>
                  <X size={18} />
                </IconButton>
              </div>
            </header>

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-5">
              {messages.map((m) => (
                <Bubble key={m.id} message={m} />
              ))}
              {typing && (
                <div className="flex gap-1 px-2 py-2" aria-label="Typing">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="size-1.5 rounded-full bg-brand-300"
                      animate={{ y: [0, -4, 0] }}
                      transition={{ duration: 0.38, delay: i * 0.08 }}
                    />
                  ))}
                </div>
              )}
              {!typing && lastAssistant?.chips && messages[messages.length - 1] === lastAssistant && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {lastAssistant.chips.map((c, i) => (
                    <motion.button
                      key={lastAssistant.id + c}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.05 + i * 0.04 }}
                      onClick={() => send(c)}
                      className="cursor-pointer rounded-full border border-brand-200 bg-surface px-3.5 py-1.5 text-sm font-semibold text-brand-700 transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:bg-brand-50 active:scale-95"
                    >
                      {c}
                    </motion.button>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={submit} className="flex gap-2 border-t border-line bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="e.g. 18/20 physio quiz"
                autoComplete="off"
                className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-paper px-4 text-base placeholder:text-muted/70 focus:border-brand-400 focus:bg-surface focus:outline-none"
                aria-label="Message"
              />
              <button
                type="submit"
                disabled={!text.trim() || typing}
                aria-label="Send"
                className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-brand-500 text-on-brand transition-all hover:bg-brand-600 active:scale-90 disabled:opacity-30"
              >
                <Send size={18} />
              </button>
            </form>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Bubble({ message: m }: { message: ChatMessage }) {
  const mine = m.role === 'user'
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25 }}
      className={cn('flex', mine ? 'justify-end' : 'justify-start')}
    >
      <div className={cn('max-w-[85%] space-y-2', mine && 'flex flex-col items-end')}>
        <div
          className={cn(
            'rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line',
            mine ? 'rounded-br-md bg-brand-500 text-on-brand' : 'rounded-bl-md border border-line bg-surface text-ink',
          )}
        >
          {m.text}
        </div>
        {m.card && (
          <motion.div
            initial={{ opacity: 0, rotateX: -20 }}
            animate={{ opacity: 1, rotateX: 0 }}
            transition={{ delay: 0.1, type: 'spring', damping: 18 }}
            className="rounded-2xl bg-brand-600 px-4 py-3 text-on-brand shadow-soft"
          >
            <p className="text-xs font-semibold text-on-brand/80">{m.card.label}</p>
            <p className="font-display text-4xl leading-tight tabular-nums">{m.card.value}</p>
            <p className="text-xs font-semibold whitespace-pre text-on-brand/80">{m.card.sub}</p>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
