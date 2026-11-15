import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Camera, FileText, FileType2, Loader2, Presentation, Trash2, Upload, WifiOff } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { courseText, fileRules } from '../../data/course'
import { filesAvailable, formatSize, isImage, listFiles, removeFile, uploadFile, type StoredFile } from '../../lib/files'
import { showToast } from '../../lib/toast'

type Load = 'loading' | 'ready' | 'offline'

const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

function FileIcon({ file }: { file: StoredFile }) {
  if (file.type.includes('presentation') || /\.pptx$/i.test(file.name)) return <Presentation size={22} />
  if (file.type.includes('word') || /\.docx$/i.test(file.name)) return <FileType2 size={22} />
  return <FileText size={22} />
}

/** Slides, PDFs and photos for a course, saved in the student's account. */
export function FilesSection({ courseId }: { courseId: string }) {
  const [files, setFiles] = useState<StoredFile[]>([])
  const [load, setLoad] = useState<Load>('loading')
  const [uploading, setUploading] = useState<string[]>([])
  const [confirm, setConfirm] = useState<StoredFile>()
  const pick = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)

  const refresh = useCallback(async () => {
    if (!filesAvailable()) return setLoad('offline')
    try {
      setFiles(await listFiles(courseId))
      setLoad('ready')
    } catch {
      setLoad('offline')
    }
  }, [courseId])

  useEffect(() => {
    refresh()
    window.addEventListener('online', refresh)
    return () => window.removeEventListener('online', refresh)
  }, [refresh])

  const add = async (list: FileList | null) => {
    const chosen = [...(list ?? [])]
    if (!chosen.length) return
    setUploading((u) => [...u, ...chosen.map((f) => f.name)])
    for (const f of chosen) {
      const problem = await uploadFile(courseId, f)
      if (problem) showToast(problem)
      setUploading((u) => {
        const i = u.indexOf(f.name)
        return i < 0 ? u : [...u.slice(0, i), ...u.slice(i + 1)]
      })
    }
    await refresh()
  }

  const remove = async (f: StoredFile) => {
    setFiles((all) => all.filter((x) => x.path !== f.path))
    const problem = await removeFile(f.path)
    if (problem) {
      showToast(problem)
      refresh()
    } else showToast(`Deleted ${f.name}`)
  }

  const canUpload = load === 'ready'

  return (
    <Card>
      <CardTitle
        action={
          canUpload && (
            <div className="flex gap-1.5">
              {isTouch() && (
                <Button size="sm" variant="secondary" icon={<Camera size={14} />} onClick={() => camera.current?.click()}>
                  Take photo
                </Button>
              )}
              <Button size="sm" icon={<Upload size={14} />} onClick={() => pick.current?.click()}>
                Upload
              </Button>
            </div>
          )
        }
      >
        {courseText.files.title}
      </CardTitle>

      <input ref={pick} type="file" multiple accept={fileRules.accept} className="hidden" onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => (add(e.target.files), (e.target.value = ''))}
      />

      {load === 'loading' && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-brand-50" />
          ))}
        </div>
      )}

      {load === 'offline' && (
        <div className="flex items-start gap-3 rounded-2xl bg-brand-50 px-4 py-3 text-sm">
          <WifiOff size={16} className="mt-0.5 shrink-0 text-brand-600" />
          <p>{filesAvailable() ? courseText.files.offline : courseText.files.noAccount}</p>
        </div>
      )}

      {load === 'ready' && files.length === 0 && uploading.length === 0 && (
        <button
          onClick={() => pick.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center rounded-2xl border border-dashed border-brand-300 px-6 py-10 text-center transition-colors hover:bg-brand-50"
        >
          <Upload size={20} className="text-brand-500" />
          <p className="mt-2 font-semibold">Add your first file</p>
          <p className="mt-1 max-w-xs text-xs text-muted">{courseText.files.empty}</p>
          <p className="mt-2 text-[11px] text-muted">
            PDF, photos, Word or PowerPoint · up to {fileRules.maxFileMB} MB each
          </p>
        </button>
      )}

      {load === 'ready' && (files.length > 0 || uploading.length > 0) && (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <AnimatePresence initial={false}>
            {uploading.map((name, i) => (
              <motion.li
                key={`up-${name}-${i}`}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-brand-300 p-3 text-center"
              >
                <Loader2 size={20} className="animate-spin text-brand-500" />
                <span className="line-clamp-1 text-xs text-muted">{name}</span>
              </motion.li>
            ))}
            {files.map((f) => (
              <motion.li key={f.path} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="group relative">
                <a
                  href={f.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-2xl border border-line bg-paper transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift"
                >
                  <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-brand-50 text-brand-600">
                    {isImage(f) && f.url ? (
                      <img src={f.url} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    ) : (
                      <FileIcon file={f} />
                    )}
                  </div>
                  <div className="px-2.5 py-2">
                    <p className="truncate text-xs font-semibold">{f.name}</p>
                    <p className="text-[11px] text-muted">{formatSize(f.size)}</p>
                  </div>
                </a>
                <button
                  onClick={() => setConfirm(f)}
                  aria-label={`Delete ${f.name}`}
                  className="absolute top-1.5 right-1.5 flex size-8 cursor-pointer items-center justify-center rounded-xl bg-surface/90 text-muted opacity-100 shadow-soft transition-all hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  <Trash2 size={14} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <Modal open={!!confirm} onClose={() => setConfirm(undefined)} title="Delete file?">
        <p className="text-sm text-muted">
          <span className="font-semibold text-ink">{confirm?.name}</span> will be deleted from your account. {courseText.files.deleteConfirm}
        </p>
        <div className="mt-6 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirm(undefined)}>
            Keep it
          </Button>
          <Button
            className="flex-1"
            icon={<Trash2 size={15} />}
            onClick={() => {
              if (confirm) remove(confirm)
              setConfirm(undefined)
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </Card>
  )
}
