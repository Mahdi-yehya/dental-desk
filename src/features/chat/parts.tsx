import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronLeft, ChevronRight, ImagePlus, MoreHorizontal, Plus, X } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, Label, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../components/ui/cn'
import { chatRules, chatText } from '../../data/chat'
import { showToast } from '../../lib/toast'
import { report } from './api'
import { timeAgo } from './logic'
import { photoUrl } from './photos'

export const ease = [0.22, 1, 0.36, 1] as const
const LETTERS = 'ABCDE'

/** "Sara · 3h · edited" (or "you", or "A classmate"). */
export function Byline({ name, mine, at, edited, className }: { name: string | null; mine?: boolean; at: string; edited?: boolean; className?: string }) {
  return (
    <p className={cn('text-xs text-muted', className)}>
      <span className="font-semibold text-ink/80">{mine ? (name ? `${name} (you)` : 'You, anonymously') : (name ?? chatText.anonymous)}</span>
      <span> · {timeAgo(at)}</span>
      {edited && <span> · {chatText.edited}</span>}
    </p>
  )
}

/** Photos in a tidy grid; tap one to see it full screen and swipe through. */
export function PhotoGrid({ names, className }: { names: string[]; className?: string }) {
  const [open, setOpen] = useState<number>()
  if (!names.length) return null
  return (
    <>
      <div className={cn('grid gap-1.5', names.length === 1 ? 'grid-cols-1' : 'grid-cols-2', className)}>
        {names.map((n, i) => (
          <button
            key={n}
            type="button"
            onClick={() => setOpen(i)}
            className={cn(
              'group relative cursor-zoom-in overflow-hidden rounded-2xl bg-brand-50',
              names.length === 1 ? 'aspect-[4/3] max-h-96' : 'aspect-square',
              names.length === 3 && i === 0 && 'col-span-2 aspect-[2/1]',
            )}
          >
            <img src={photoUrl(n)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
          </button>
        ))}
      </div>
      <Lightbox names={names} index={open} onIndex={setOpen} />
    </>
  )
}

function Lightbox({ names, index, onIndex }: { names: string[]; index?: number; onIndex: (i?: number) => void }) {
  const go = (d: number) => index !== undefined && onIndex((index + d + names.length) % names.length)
  useEffect(() => {
    if (index === undefined) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onIndex(undefined)
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return createPortal(
    <AnimatePresence>
      {index !== undefined && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => onIndex(undefined)}
        >
          <motion.img
            key={names[index]}
            src={photoUrl(names[index])}
            alt=""
            className="max-h-full max-w-full rounded-xl object-contain"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25, ease }}
            drag={names.length > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={(_, info) => Math.abs(info.offset.x) > 60 && go(info.offset.x < 0 ? 1 : -1)}
            onClick={(e) => e.stopPropagation()}
          />
          <button aria-label="Close" className="absolute top-4 right-4 flex size-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
            <X size={20} />
          </button>
          {names.length > 1 && (
            <>
              <button aria-label="Previous photo" onClick={(e) => (e.stopPropagation(), go(-1))} className="absolute left-3 hidden size-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex">
                <ChevronLeft size={22} />
              </button>
              <button aria-label="Next photo" onClick={(e) => (e.stopPropagation(), go(1))} className="absolute right-3 hidden size-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex">
                <ChevronRight size={22} />
              </button>
              <p className="absolute bottom-5 text-sm font-semibold text-white/80 tabular-nums">
                {index + 1} / {names.length}
              </p>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Photos chosen for a post or reply: already uploaded ones (kept) plus new files. */
export function PhotoPicker({
  kept,
  onKept,
  files,
  onFiles,
  compact,
  hideButton,
}: {
  kept: string[]
  onKept: (names: string[]) => void
  files: File[]
  onFiles: (files: File[]) => void
  compact?: boolean
  /** only show the chosen photos (the add button lives elsewhere) */
  hideButton?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const room = chatRules.maxPhotos - kept.length - files.length
  const previews = useObjectUrls(files)
  const add = (list: FileList | null) => {
    if (!list) return
    const images = [...list].filter((f) => f.type.startsWith('image/'))
    if (images.length > room) showToast(`Up to ${chatRules.maxPhotos} photos`)
    onFiles([...files, ...images.slice(0, Math.max(0, room))])
  }
  const thumbs = [...kept.map((n) => ({ key: n, src: photoUrl(n), remove: () => onKept(kept.filter((k) => k !== n)) })), ...files.map((f, i) => ({ key: `${f.name}-${i}-${f.size}`, src: previews[i], remove: () => onFiles(files.filter((_, j) => j !== i)) }))]

  return (
    <div className={cn(hideButton && 'contents')}>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
      {thumbs.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          <AnimatePresence initial={false}>
            {thumbs.map((t) => (
              <motion.div key={t.key} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="relative size-16 overflow-hidden rounded-xl bg-brand-50">
                {t.src && <img src={t.src} alt="" className="size-full object-cover" />}
                <button type="button" aria-label="Remove photo" onClick={t.remove} className="absolute top-1 right-1 flex size-5 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white">
                  <X size={12} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      {hideButton ? null : compact ? (
        <IconButton type="button" label={chatText.photos.add} onClick={() => input.current?.click()} disabled={room <= 0} className="disabled:opacity-40">
          <ImagePlus size={18} />
        </IconButton>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" variant="secondary" size="sm" icon={<ImagePlus size={15} />} onClick={() => input.current?.click()} disabled={room <= 0}>
            {chatText.photos.add}
          </Button>
          <span className="text-xs text-muted">{chatText.photos.rule}</span>
        </div>
      )}
    </div>
  )
}

function useObjectUrls(files: File[]) {
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    const next = files.map((f) => URL.createObjectURL(f))
    setUrls(next)
    return () => next.forEach((u) => URL.revokeObjectURL(u))
  }, [files])
  return urls
}

/** A past-exam multiple choice question: tap an option to check it. */
export function McqPractice({ options, correct, answer }: { options: string[]; correct: number; answer: string | null }) {
  const [picked, setPicked] = useState<number>()
  const answered = picked !== undefined
  return (
    <div className="mt-4">
      <div className="grid gap-2">
        {options.map((opt, i) => {
          const state = !answered ? 'idle' : i === correct ? 'right' : i === picked ? 'wrong' : 'other'
          return (
            <motion.button
              key={i}
              type="button"
              whileTap={answered ? undefined : { scale: 0.98 }}
              onClick={() => !answered && setPicked(i)}
              disabled={answered}
              className={cn(
                'flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition-all duration-200',
                state === 'idle' && 'cursor-pointer border-line hover:border-brand-300 hover:bg-brand-50',
                state === 'right' && 'border-brand-500 bg-brand-500 text-on-brand',
                state === 'wrong' && 'border-ink/40 bg-brand-50 line-through decoration-ink/40',
                state === 'other' && 'border-line opacity-50',
              )}
            >
              <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold', state === 'right' ? 'bg-on-brand/20' : 'bg-brand-50 text-brand-700')}>
                {state === 'right' ? <Check size={14} /> : state === 'wrong' ? <X size={14} /> : LETTERS[i]}
              </span>
              <span className="min-w-0 flex-1">{opt}</span>
            </motion.button>
          )
        })}
      </div>
      <AnimatePresence>
        {answered && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">{picked === correct ? 'Correct.' : `The answer is ${LETTERS[correct]}.`}</p>
              <button onClick={() => setPicked(undefined)} className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">
                Try again
              </button>
            </div>
            {answer && <p className="mt-2 rounded-2xl bg-brand-50 px-4 py-3 text-sm whitespace-pre-line">{answer}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** A written past-exam answer, hidden until asked for. */
export function RevealAnswer({ answer }: { answer: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-4">
      <button onClick={() => setOpen((o) => !o)} className="cursor-pointer text-sm font-semibold text-brand-700 transition-colors hover:text-ink">
        {open ? 'Hide answer' : 'Show answer'}
      </button>
      <AnimatePresence>
        {open && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
            <span className="mt-2 block rounded-2xl bg-brand-50 px-4 py-3 text-sm whitespace-pre-line">{answer}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Writing the options of a multiple choice question; tap a letter to mark the right one. */
export function McqEditor({ options, onOptions, correct, onCorrect }: { options: string[]; onOptions: (o: string[]) => void; correct?: number; onCorrect: (i?: number) => void }) {
  const setOption = (i: number, v: string) => onOptions(options.map((o, j) => (j === i ? v : o)))
  const remove = (i: number) => {
    onOptions(options.filter((_, j) => j !== i))
    onCorrect(correct === undefined || correct === i ? undefined : correct > i ? correct - 1 : correct)
  }
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted">Options · tap the letter of the right answer</p>
      <ul className="space-y-2">
        {options.map((o, i) => (
          <li key={i} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCorrect(i)}
              aria-label={`Option ${LETTERS[i]} is correct`}
              aria-pressed={correct === i}
              className={cn(
                'flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border text-xs font-bold transition-all active:scale-90',
                correct === i ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line text-brand-700 hover:border-brand-400',
              )}
            >
              {correct === i ? <Check size={15} /> : LETTERS[i]}
            </button>
            <Input value={o} onChange={(e) => setOption(i, e.target.value)} placeholder={`Option ${LETTERS[i]}`} aria-label={`Option ${LETTERS[i]}`} />
            {options.length > 2 && (
              <IconButton type="button" label={`Remove option ${LETTERS[i]}`} onClick={() => remove(i)}>
                <X size={15} />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
      {options.length < 5 && (
        <Button type="button" variant="ghost" size="sm" icon={<Plus size={14} />} className="mt-2" onClick={() => onOptions([...options, ''])}>
          Add option
        </Button>
      )}
    </div>
  )
}

export interface MenuAction {
  label: string
  icon: ReactNode
  onSelect: () => void
}

/** The "…" menu on a post or reply. */
export function ItemMenu({ actions, label = 'More' }: { actions: MenuAction[]; label?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  if (!actions.length) return null
  return (
    <div ref={ref} className="relative">
      <IconButton label={label} onClick={() => setOpen((o) => !o)} className="size-8" aria-expanded={open}>
        <MoreHorizontal size={16} />
      </IconButton>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.16, ease }}
            className="absolute top-full right-0 z-20 mt-1 min-w-44 origin-top-right overflow-hidden rounded-2xl border border-line bg-surface p-1 shadow-lift"
          >
            {actions.map((a) => (
              <button
                key={a.label}
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  a.onSelect()
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-ink transition-colors hover:bg-brand-50"
              >
                <span className="text-muted">{a.icon}</span>
                {a.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Report a post or reply, with an optional reason. */
export function ReportSheet({ target, onClose }: { target?: { post_id: string } | { reply_id: string }; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (target) setReason('')
  }, [target])
  const send = async () => {
    if (!target) return
    setBusy(true)
    try {
      await report(target, reason)
      showToast(chatText.report.done)
      onClose()
    } catch {
      showToast(chatText.failed)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={!!target} onClose={onClose} title={chatText.report.title}>
      <div className="space-y-4">
        <p className="text-sm text-muted">{chatText.report.hint}</p>
        <Label label={chatText.report.reason}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value.slice(0, 300))} placeholder="e.g. Rude, spam, a patient photo" className="min-h-20" />
        </Label>
        <Button className="w-full" onClick={send} disabled={busy}>
          {chatText.report.send}
        </Button>
      </div>
    </Modal>
  )
}

/** A yes/no question before deleting or removing something. */
export function Confirm({ open, title, text, yes, onYes, onClose }: { open: boolean; title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-muted">{text}</p>
      <div className="mt-6 flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          Cancel
        </Button>
        <Button
          className="flex-1"
          onClick={() => {
            onClose()
            onYes()
          }}
        >
          {yes}
        </Button>
      </div>
    </Modal>
  )
}
