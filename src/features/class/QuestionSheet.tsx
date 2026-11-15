import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Plus, Send, X } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, Label, Textarea } from '../../components/ui/Field'
import { Tabs } from '../../components/ui/Tabs'
import { cn } from '../../components/ui/cn'
import { classText } from '../../data/classShare'
import { showToast } from '../../lib/toast'
import { useProfile } from '../profile/store'
import { addQuestion, updateQuestion, type SharedQuestion } from './api'
import { refreshPending } from './admin'

type Kind = 'mcq' | 'written'
const LETTERS = 'ABCDE'

interface Props {
  open: boolean
  onClose: () => void
  code: string
  courseName: string
  /** set when editing your own question */
  question?: SharedQuestion
  onSaved: () => void
}

/** Add or edit a past question: multiple choice (2–5 options) or a written answer. */
export function QuestionSheet({ open, onClose, code, courseName, question, onSaved }: Props) {
  const [profile] = useProfile()
  const [kind, setKind] = useState<Kind>('mcq')
  const [text, setText] = useState('')
  const [options, setOptions] = useState<string[]>(['', '', '', ''])
  const [correct, setCorrect] = useState<number>()
  const [answer, setAnswer] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const name = profile.name.trim()

  useEffect(() => {
    if (!open) return
    setError('')
    setText(question?.question ?? '')
    setKind(question && !question.options ? 'written' : 'mcq')
    setOptions(question?.options ?? ['', '', '', ''])
    setCorrect(question?.correct ?? undefined)
    setAnswer(question?.answer ?? '')
    setAnonymous(!!question && !question.author_name)
  }, [open, question])

  // empty options are dropped, and the right answer moves with them
  const filled = options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o)
  const correctIndex = filled.findIndex((x) => x.i === correct)
  const mcqOk = filled.length >= 2 && correctIndex >= 0
  const ok = text.trim().length > 0 && (kind === 'written' || mcqOk)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ok) {
      if (kind === 'mcq' && filled.length >= 2 && correctIndex < 0) setError(classText.questions.pickCorrect)
      return
    }
    setBusy(true)
    setError('')
    const input = {
      course_code: code,
      course_name: courseName.slice(0, 120),
      question: text.trim().slice(0, 2000),
      options: kind === 'mcq' ? filled.map((x) => x.o.slice(0, 500)) : null,
      correct: kind === 'mcq' ? correctIndex : null,
      answer: answer.trim().slice(0, 4000) || null,
      author_name: anonymous || !name ? null : name.slice(0, 60),
    }
    try {
      if (question) await updateQuestion(question.id, input)
      else await addQuestion(input)
      refreshPending()
      showToast(question ? 'Question saved' : 'Sent for approval')
      onSaved()
      onClose()
    } catch {
      setError(classText.failed)
    } finally {
      setBusy(false)
    }
  }

  const setOption = (i: number, v: string) => setOptions((os) => os.map((o, j) => (j === i ? v : o)))
  const removeOption = (i: number) => {
    setOptions((os) => os.filter((_, j) => j !== i))
    setCorrect((c) => (c === undefined || c === i ? undefined : c > i ? c - 1 : c))
  }

  return (
    <Modal open={open} onClose={onClose} title={question ? 'Edit question' : classText.questions.add} wide>
      <form onSubmit={submit} className="space-y-5">
        <Tabs<Kind>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'mcq', label: classText.questions.mcq },
            { value: 'written', label: classText.questions.written },
          ]}
          className="w-full [&>button]:flex-1"
        />

        <Label label="Question">
          <Textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Which tooth has the longest root in the mouth?" className="min-h-24" />
        </Label>

        {kind === 'mcq' && (
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">Options · {classText.questions.pickCorrect}</p>
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {options.map((o, i) => (
                  <motion.li key={i} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCorrect(i)}
                      aria-label={`Option ${LETTERS[i]} is correct`}
                      aria-pressed={correct === i}
                      className={cn(
                        'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border text-xs font-bold transition-all active:scale-90',
                        correct === i ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line text-brand-700 hover:border-brand-400',
                      )}
                    >
                      {correct === i ? <Check size={15} /> : LETTERS[i]}
                    </button>
                    <Input value={o} onChange={(e) => setOption(i, e.target.value)} placeholder={`Option ${LETTERS[i]}`} aria-label={`Option ${LETTERS[i]}`} />
                    {options.length > 2 && (
                      <IconButton label={`Remove option ${LETTERS[i]}`} onClick={() => removeOption(i)} type="button">
                        <X size={15} />
                      </IconButton>
                    )}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {options.length < 5 && (
              <Button type="button" variant="ghost" size="sm" icon={<Plus size={14} />} className="mt-2" onClick={() => setOptions((os) => [...os, ''])}>
                Add option
              </Button>
            )}
          </div>
        )}

        <Label label={kind === 'mcq' ? 'Explanation (optional)' : 'Answer (optional)'}>
          <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={kind === 'mcq' ? 'Why that answer is right' : 'The answer, as you’d write it in the exam'} />
        </Label>

        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line px-4 py-3 transition-colors hover:border-brand-300">
          <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="size-4 accent-brand-500" />
          <span className="text-sm">
            <span className="font-semibold">{classText.share.anonymous}</span>
            <span className="block text-xs text-muted">{anonymous || !name ? 'Shown as “A classmate”' : `Shown as “${name}”`}</span>
          </span>
        </label>

        {!question && <p className="text-xs text-muted">{classText.share.review}</p>}
        {error && <p className="text-sm font-semibold text-ink">{error}</p>}
        <Button type="submit" className="w-full" icon={<Send size={16} />} disabled={busy || !text.trim()}>
          {busy ? 'Sending…' : question ? 'Save' : classText.questions.send}
        </Button>
      </form>
    </Modal>
  )
}
