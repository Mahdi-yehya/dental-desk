import { useEffect, useState, type FormEvent } from 'react'
import { Send } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { Label, Textarea } from '../../components/ui/Field'
import { chatRules, chatText } from '../../data/chat'
import { showToast } from '../../lib/toast'
import { useProfile } from '../profile/store'
import { createPost, editPost, type ChatPost } from './api'
import { PhotoPicker } from './parts'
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

/** Ask a question, with up to 4 photos. */
export function PostComposer({ open, onClose, code, courseName, post, onSaved }: Props) {
  const [profile] = useProfile()
  const [body, setBody] = useState('')
  const [kept, setKept] = useState<string[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [anonymous, setAnonymous] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const name = profile.name.trim()

  useEffect(() => {
    if (!open) return
    setError('')
    setBody(post?.body ?? '')
    setKept(post?.photos ?? [])
    setFiles([])
    setAnonymous(!!post && !post.author_name)
  }, [open, post])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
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
    }
    try {
      if (post) {
        await editPost(post.id, fields)
        // photos taken out while editing are deleted too
        await removePhotos(post.photos.filter((p) => !kept.includes(p)))
        showToast('Saved')
        onSaved(post.id)
      } else {
        const id = await createPost({ ...fields, course_code: code, course_name: courseName.slice(0, 120), author_name: anonymous || !name ? null : name.slice(0, 60) })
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
        <Label label={chatText.compose.question}>
          <Textarea
            autoFocus
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={chatText.compose.questionPlaceholder}
            maxLength={chatRules.maxBody}
            className="min-h-28"
          />
        </Label>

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
