import { useEffect, useState, type FormEvent } from 'react'
import { Send } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Label, Textarea } from '../../components/ui/Field'
import { Tabs } from '../../components/ui/Tabs'
import { chatRules, chatText } from '../../data/chat'
import { showToast } from '../../lib/toast'
import { useProfile } from '../profile/store'
import { createPost, editPost, type ChatPost, type PostKind } from './api'
import { cleanMcq } from './logic'
import { McqEditor, PhotoPicker } from './parts'
import { removePhotos, uploadPhotos } from './photos'
import { markSeen, refreshThreads } from './unread'

interface Props {
  open: boolean
  onClose: () => void
  code: string
  courseName: string
  /** set when editing your own post */
  post?: ChatPost
  onSaved: (id: string) => void
}

/** Ask a question (with photos) or share a past-exam question (optionally multiple choice). */
export function PostComposer({ open, onClose, code, courseName, post, onSaved }: Props) {
  const [profile] = useProfile()
  const [kind, setKind] = useState<PostKind>('question')
  const [body, setBody] = useState('')
  const [kept, setKept] = useState<string[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [mcq, setMcq] = useState(false)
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
    setKind(post?.kind ?? 'question')
    setBody(post?.body ?? '')
    setKept(post?.photos ?? [])
    setFiles([])
    setMcq(!!post?.options)
    setOptions(post?.options ?? ['', '', '', ''])
    setCorrect(post?.correct ?? undefined)
    setAnswer(post?.answer ?? '')
    setAnonymous(!!post && !post.author_name)
  }, [open, post])

  const isExam = kind === 'exam'
  const choice = isExam && mcq ? cleanMcq(options, correct) : undefined

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
    if (isExam && mcq && !choice) return setError('Fill in at least 2 options and tap the letter of the right one.')
    setBusy(true)
    setError('')
    const up = await uploadPhotos(files)
    if (up.error) {
      await removePhotos(up.names)
      setBusy(false)
      return setError(up.error)
    }
    const fields = {
      body: body.trim().slice(0, chatRules.maxBody),
      photos: [...kept, ...up.names],
      options: choice?.options ?? null,
      correct: choice?.correct ?? null,
      answer: isExam ? answer.trim().slice(0, chatRules.maxBody) || null : null,
    }
    try {
      if (post) {
        await editPost(post.id, fields)
        // photos taken out while editing are deleted too
        await removePhotos(post.photos.filter((p) => !kept.includes(p)))
        showToast('Saved')
        onSaved(post.id)
      } else {
        const id = await createPost({ ...fields, kind, course_code: code, course_name: courseName.slice(0, 120), author_name: anonymous || !name ? null : name.slice(0, 60) })
        markSeen(id)
        refreshThreads()
        onSaved(id)
      }
      onClose()
    } catch {
      await removePhotos(up.names)
      setError(chatText.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={post ? chatText.compose.editTitle : chatText.compose.newTitle} wide>
      <form onSubmit={submit} className="space-y-5">
        {!post && (
          <Tabs<PostKind>
            value={kind}
            onChange={setKind}
            options={[
              { value: 'question', label: chatText.kinds.question },
              { value: 'exam', label: chatText.kinds.exam },
            ]}
            className="w-full [&>button]:flex-1"
          />
        )}

        <Label label={isExam ? chatText.compose.exam : chatText.compose.question}>
          <Textarea
            autoFocus
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={isExam ? chatText.compose.examPlaceholder : chatText.compose.questionPlaceholder}
            maxLength={chatRules.maxBody}
            className="min-h-28"
          />
        </Label>

        {isExam && (
          <>
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" checked={mcq} onChange={(e) => setMcq(e.target.checked)} className="size-4 accent-brand-500" />
              <span className="text-sm font-semibold">{chatText.compose.mcq}</span>
            </label>
            {mcq && <McqEditor options={options} onOptions={setOptions} correct={correct} onCorrect={setCorrect} />}
            <Label label={chatText.compose.answer}>
              <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={mcq ? 'Why that answer is right' : 'The answer, as you’d write it in the exam'} />
            </Label>
          </>
        )}

        <PhotoPicker kept={kept} onKept={setKept} files={files} onFiles={setFiles} />

        {!post && (
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line px-4 py-3 transition-colors hover:border-brand-300">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="size-4 accent-brand-500" />
            <span className="text-sm">
              <span className="font-semibold">{chatText.compose.anonymous}</span>
              <span className="block text-xs text-muted">{anonymous || !name ? chatText.compose.anonymousHint : `Shown as “${name}”`}</span>
            </span>
          </label>
        )}

        {error && <p className="text-sm font-semibold text-ink">{error}</p>}
        <Button type="submit" className="w-full" icon={<Send size={16} />} disabled={busy || !body.trim()}>
          {busy ? (files.length ? 'Uploading photos…' : 'Posting…') : post ? chatText.compose.save : chatText.compose.post}
        </Button>
      </form>
    </Modal>
  )
}
