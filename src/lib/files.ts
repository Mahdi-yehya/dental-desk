import { fileRules } from '../data/course'
import { uid } from './id'
import { supabase } from './supabase'

/**
 * A course's uploaded files (slides, PDFs, photos), kept in the private `course-files`
 * bucket under `<userId>/<courseId>/`. The storage policies only let a student reach
 * their own folder. The bucket is the list: nothing about files is stored elsewhere.
 */
const BUCKET = 'course-files'
const MB = 1024 * 1024

export interface StoredFile {
  path: string
  name: string
  size: number
  type: string
  createdAt?: string
  /** a link that works for an hour */
  url?: string
}

export const filesAvailable = () => !!supabase

async function userId() {
  if (!supabase) return undefined
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id
}

const bucket = () => supabase!.storage.from(BUCKET)

/** "Lecture 3 – Caries (final).pdf" → "Lecture-3-Caries-final.pdf". Storage keys only allow simple characters. */
export function safeName(name: string) {
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : ''
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 80)
  return `${base || 'file'}${ext ? `.${ext}` : ''}`
}

/** The name to show: the stored name without its id prefix. */
export const displayName = (stored: string) => stored.split('__').slice(1).join('__') || stored

export const isImage = (f: Pick<StoredFile, 'type' | 'name'>) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < MB) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)} MB`
}

/** Everything in one course, newest first, each with a link to open it. */
export async function listFiles(courseId: string): Promise<StoredFile[]> {
  const me = await userId()
  if (!me) throw new Error('signed out')
  const folder = `${me}/${courseId}`
  const { data, error } = await bucket().list(folder, { limit: 500, sortBy: { column: 'created_at', order: 'desc' } })
  if (error) throw error
  const files = (data ?? [])
    .filter((o) => o.id)
    .map((o) => ({
      path: `${folder}/${o.name}`,
      name: displayName(o.name),
      size: Number(o.metadata?.size ?? 0),
      type: String(o.metadata?.mimetype ?? ''),
      createdAt: o.created_at ?? undefined,
    }))
  if (!files.length) return files
  const { data: links } = await bucket().createSignedUrls(
    files.map((f) => f.path),
    60 * 60,
  )
  const byPath = new Map((links ?? []).map((l) => [l.path, l.signedUrl]))
  return files.map((f) => ({ ...f, url: byPath.get(f.path) ?? undefined }))
}

/** Every file path this student has, by course folder. */
async function allMyPaths(): Promise<string[]> {
  const me = await userId()
  if (!me) return []
  const { data: folders, error } = await bucket().list(me, { limit: 1000 })
  if (error) throw error
  const paths: string[] = []
  for (const f of folders ?? []) {
    if (f.id) {
      paths.push(`${me}/${f.name}`)
      continue
    }
    const { data } = await bucket().list(`${me}/${f.name}`, { limit: 1000 })
    for (const o of data ?? []) if (o.id) paths.push(`${me}/${f.name}/${o.name}`)
  }
  return paths
}

/** How much space this student uses, in bytes. */
export async function usedBytes(): Promise<number> {
  const me = await userId()
  if (!me) return 0
  const { data: folders } = await bucket().list(me, { limit: 1000 })
  let total = 0
  for (const f of folders ?? []) {
    if (f.id) continue
    const { data } = await bucket().list(`${me}/${f.name}`, { limit: 1000 })
    for (const o of data ?? []) total += Number(o.metadata?.size ?? 0)
  }
  return total
}

/** Photos get resized and saved as JPEG before upload; anything the browser can't draw goes up as it is. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  try {
    const img = await createImageBitmap(file)
    const scale = Math.min(1, fileRules.photoMaxPx / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    img.close()
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', fileRules.photoQuality))
    if (!blob || blob.size >= file.size) return file
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg' })
  } catch {
    return file
  }
}

/** Uploads one file to a course. Returns a friendly message when it can't. */
export async function uploadFile(courseId: string, original: File): Promise<string | undefined> {
  const me = await userId()
  if (!supabase || !me) return 'Sign in to upload files.'
  if (!navigator.onLine) return 'You’re offline. Try again when you’re connected.'
  const file = await shrinkPhoto(original)
  const type = file.type || guessType(file.name)
  if (!fileRules.mimeTypes.includes(type)) return 'Only PDFs, photos, Word and PowerPoint files can be added.'
  if (file.size > fileRules.maxFileMB * MB) return `That file is over ${fileRules.maxFileMB} MB.`
  const used = await usedBytes().catch(() => 0)
  if (used + file.size > fileRules.perStudentMB * MB)
    return `Your files are full (${fileRules.perStudentMB} MB). Delete some old ones to make room.`
  const { error } = await bucket().upload(`${me}/${courseId}/${uid()}__${safeName(file.name)}`, file, { contentType: type, upsert: false })
  return error ? 'That file couldn’t be uploaded. Try again.' : undefined
}

function guessType(name: string) {
  const ext = name.split('.').pop()?.toLowerCase()
  const types: Record<string, string> = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    heic: 'image/heic',
    heif: 'image/heif',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  }
  return types[ext ?? ''] ?? ''
}

export async function removeFile(path: string) {
  const { error } = await bucket().remove([path])
  return error ? 'That file couldn’t be deleted. Try again.' : undefined
}

/** How many files these courses have (0 when files aren't available). */
export async function countFiles(courseIds: string[]) {
  if (!supabase || !courseIds.length) return 0
  const me = await userId()
  if (!me) return 0
  let n = 0
  for (const id of courseIds) {
    const { data } = await bucket().list(`${me}/${id}`, { limit: 1000 })
    n += (data ?? []).filter((o) => o.id).length
  }
  return n
}

/** Deletes every file of these courses. */
export async function removeCourseFiles(courseIds: string[]) {
  const me = await userId()
  if (!supabase || !me) return
  for (const id of courseIds) {
    const { data } = await bucket().list(`${me}/${id}`, { limit: 1000 })
    const paths = (data ?? []).filter((o) => o.id).map((o) => `${me}/${id}/${o.name}`)
    if (paths.length) await bucket().remove(paths)
  }
}

/** Deletes all of this student's files (when they delete their account). */
export async function removeAllMyFiles(): Promise<string | undefined> {
  if (!supabase) return undefined
  try {
    const paths = await allMyPaths()
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await bucket().remove(paths.slice(i, i + 100))
      if (error) throw error
    }
    return undefined
  } catch {
    return 'Your files couldn’t be deleted right now, so the account wasn’t deleted. Check your connection and try again.'
  }
}
