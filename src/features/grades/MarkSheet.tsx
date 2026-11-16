import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, Trash2 } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { bandForPercent, formatMark, formatPercent, isWeighted, remainingWeight, type Assessment, type Course } from '../../lib/gpa'
import { uid } from '../../lib/id'
import { kindOf, MARK_KINDS, nextMarkName, previewPercent, suggestedMaxes, upsertMark, usualMax } from './ops'

interface Props {
  open: boolean
  onClose: () => void
  course: Course
  /** set when editing an existing mark */
  mark?: Assessment
  onSave: (course: Course) => void
  onDelete?: (mark: Assessment) => void
  /** the course after this one: after saving, offer to go straight on to it */
  next?: Course
  /** go on to `next`, keeping the kind just used (Quiz, Midterm…) */
  onNext?: (kind: string) => void
  /** a new mark starts with this kind picked */
  initialKind?: string
}

const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')))

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.93 }}
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        'h-10 cursor-pointer rounded-xl border px-3.5 text-sm font-semibold transition-colors',
        on ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line bg-surface hover:border-brand-300',
      )}
    >
      {children}
    </motion.button>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      <p className="mb-2.5 text-xs font-bold tracking-[0.14em] text-muted uppercase">
        {title}
        {hint && <span className="ml-2 font-semibold tracking-normal normal-case">{hint}</span>}
      </p>
      {children}
    </section>
  )
}

/** One simple screen to add or edit a mark: what it was, what you got, what it's worth. */
export function MarkSheet({ open, onClose, course, mark, onSave, onDelete, next, onNext, initialKind }: Props) {
  const [kind, setKind] = useState<string>('')
  // after saving with a next course: the "Saved · Next" screen, holding what was saved
  const [saved, setSaved] = useState<{ name: string; kind: string }>()
  const [otherName, setOtherName] = useState('')
  const [score, setScore] = useState('')
  const [max, setMax] = useState('')
  const [weight, setWeight] = useState('')
  // until you type an "out of" yourself, picking a kind fills in that kind's usual total
  const [maxTouched, setMaxTouched] = useState(false)

  // fill the form each time it opens
  useEffect(() => {
    if (!open) return
    setSaved(undefined)
    if (mark) {
      const k = kindOf(mark.name)
      setKind(k ?? 'Other')
      setOtherName(k ? '' : mark.name)
      setScore(String(mark.score))
      setMax(String(mark.max))
      setWeight(mark.weight ? String(mark.weight) : '')
      setMaxTouched(true)
    } else {
      const start = initialKind && initialKind !== 'Other' ? initialKind : ''
      setKind(start)
      setOtherName('')
      setScore('')
      // only pre-fill a total we've actually seen in this course; otherwise let them pick
      setMax(String((start ? usualMax(course, start) : undefined) ?? usualMax(course) ?? ''))
      setWeight('')
      setMaxTouched(false)
    }
    // a new course (from "Next") refills the form; the kind is read once per course
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mark, course.id])

  const s = num(score)
  const m = num(max)
  const w = num(weight)
  const valid = !Number.isNaN(s) && s >= 0 && !Number.isNaN(m) && m > 0
  const over = valid && s > m

  // editing keeps the mark's name unless its kind is changed; new marks get the next number
  const name =
    kind === 'Other'
      ? otherName.trim() || 'Mark'
      : mark && (kind === '' || kind === kindOf(mark.name))
        ? mark.name
        : kind
          ? nextMarkName(course, kind, mark?.id)
          : `Mark ${(course.assessments?.length ?? 0) + 1}`

  const draft: Assessment | undefined = valid ? { id: mark?.id ?? uid(), name, score: s, max: m, ...(w > 0 && w <= 100 ? { weight: w } : {}) } : undefined
  const preview = draft ? previewPercent(course, draft) : undefined
  const band = preview !== undefined ? bandForPercent(preview) : undefined

  // what it's worth: the share left, the usual share for this kind, and common values
  const others = { ...course, assessments: (course.assessments ?? []).filter((a) => a.id !== mark?.id) }
  const left = isWeighted(others) ? remainingWeight(others) : 100
  const usual = kind ? (course.assessments ?? []).filter((a) => a.id !== mark?.id && a.name.startsWith(kind) && a.weight).at(-1)?.weight : undefined
  const weights = [...new Set([usual, left > 0 && left < 100 ? left : undefined, 10, 20, 25, 30, 40, 50].filter((n): n is number => !!n))].slice(0, 7)
  const maxes = suggestedMaxes(course, kind && kind !== 'Other' ? kind : undefined)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    onSave(upsertMark(course, draft))
    if (next && onNext && !mark) setSaved({ name: draft.name, kind })
    else onClose()
  }

  if (saved && next && onNext) {
    return (
      <Modal open={open} onClose={onClose} title="Saved">
        <div className="text-center">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 14 }}
            className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-500 text-on-brand"
          >
            <Check size={26} strokeWidth={3} />
          </motion.div>
          <p className="mt-4 text-sm text-muted">
            {saved.name} saved to <span className="font-semibold text-ink">{course.name}</span>
          </p>
        </div>
        <Button size="lg" className="mt-6 w-full flex-row-reverse" icon={<ArrowRight size={18} />} onClick={() => onNext(saved.kind)}>
          <span className="truncate">Next: {next.name || next.code}</span>
        </Button>
        <Button variant="ghost" className="mt-2 w-full" onClick={onClose}>
          Done
        </Button>
      </Modal>
    )
  }

  return (
    <Modal open={open} onClose={onClose} title={mark ? 'Edit mark' : 'Add a mark'}>
      <p className="-mt-3 mb-5 text-sm text-muted">
        {course.name}
        {course.code && <span className="ml-1.5 font-mono text-xs">{course.code}</span>}
      </p>
      <form onSubmit={save}>
        <Section title="What was it?">
          <div className="flex flex-wrap gap-2">
            {MARK_KINDS.map((k) => (
              <Chip
                key={k}
                on={kind === k}
                onClick={() => {
                  const next = kind === k ? '' : k
                  setKind(next)
                  const usual = next ? usualMax(course, next) : undefined
                  if (usual && !maxTouched) setMax(String(usual))
                }}
              >
                {k}
              </Chip>
            ))}
            <Chip on={kind === 'Other'} onClick={() => setKind(kind === 'Other' ? '' : 'Other')}>
              Other
            </Chip>
          </div>
          <AnimatePresence>
            {kind === 'Other' && (
              <motion.input
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 44 }}
                exit={{ opacity: 0, height: 0 }}
                value={otherName}
                onChange={(e) => setOtherName(e.target.value)}
                placeholder="e.g. Spotter exam, Oral exam"
                className="mt-2 w-full rounded-xl border border-line bg-paper px-3.5 text-sm focus:border-brand-400 focus:outline-none"
                aria-label="Name of the mark"
                autoFocus
              />
            )}
          </AnimatePresence>
        </Section>

        <Section title="Your mark">
          <div className="flex items-center gap-3">
            <input
              value={score}
              onChange={(e) => setScore(e.target.value)}
              inputMode="decimal"
              placeholder="18"
              aria-label="Your score"
              className={cn(
                'h-16 w-full min-w-0 flex-1 rounded-2xl border bg-paper text-center font-display text-4xl tabular-nums focus:border-brand-400 focus:outline-none',
                over ? 'border-brand-500' : 'border-line',
              )}
            />
            <span className="shrink-0 text-sm font-semibold text-muted">out of</span>
            <input
              value={max}
              onChange={(e) => {
                setMax(e.target.value)
                setMaxTouched(true)
              }}
              inputMode="decimal"
              placeholder="20"
              aria-label="Out of"
              className="h-16 w-full min-w-0 flex-1 rounded-2xl border border-line bg-paper text-center font-display text-4xl tabular-nums focus:border-brand-400 focus:outline-none"
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {maxes.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setMax(String(n))
                  setMaxTouched(true)
                }}
                className={cn(
                  'h-8 cursor-pointer rounded-lg px-3 text-xs font-bold transition-colors',
                  m === n ? 'bg-brand-500 text-on-brand' : 'bg-brand-50 text-brand-700 hover:bg-brand-100',
                )}
              >
                / {n}
              </button>
            ))}
          </div>
          {over && <p className="mt-2 text-xs text-brand-700">That’s more than it’s out of. Fine if it’s a bonus.</p>}
        </Section>

        <Section title="Worth" hint="of the course grade">
          <div className="flex flex-wrap gap-2">
            {weights.map((n) => (
              <Chip key={n} on={w === n} onClick={() => setWeight(w === n ? '' : String(n))}>
                {formatMark(n)}%
              </Chip>
            ))}
            <Chip on={weight === ''} onClick={() => setWeight('')}>
              Not sure
            </Chip>
            <label className="flex h-10 items-center gap-1 rounded-xl border border-line bg-surface px-3 text-sm">
              <input
                value={weights.includes(w) ? '' : weight}
                onChange={(e) => setWeight(e.target.value)}
                inputMode="decimal"
                placeholder="Other"
                className="w-12 bg-transparent text-right text-base font-semibold lg:text-sm placeholder:font-normal placeholder:text-muted focus:outline-none"
                aria-label="Other percentage"
              />
              %
            </label>
          </div>
          {left < 100 && <p className="mt-2 text-xs text-muted">{formatMark(left)}% of the grade isn’t assigned yet.</p>}
          {isWeighted(others) && weight === '' && <p className="mt-2 text-xs text-brand-700">Without a %, this mark won’t count in the grade.</p>}
        </Section>

        <AnimatePresence>
          {preview !== undefined && band && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-6 flex items-center justify-between rounded-2xl bg-brand-500 px-4 py-3 text-on-brand"
            >
              <span className="text-sm font-semibold">{mark ? 'With this change' : 'With this mark'}, {course.name}</span>
              <span className="text-right">
                <span className="block font-display text-3xl leading-none tabular-nums">{formatPercent(preview)}%</span>
                <span className="text-xs font-bold opacity-80">{band.letter}</span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-6 flex gap-2">
          {mark && onDelete && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              icon={<Trash2 size={16} />}
              onClick={() => {
                onDelete(mark)
                onClose()
              }}
              aria-label="Delete mark"
            />
          )}
          <Button type="submit" size="lg" className="flex-1" disabled={!valid}>
            {mark ? 'Save changes' : `Save ${name}`}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
