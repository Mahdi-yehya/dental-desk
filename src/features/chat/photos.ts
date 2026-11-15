import { chatRules } from '../../data/chat'
import { supabase } from '../../lib/supabase'

/**
 * Chat photos live in the public `chat-photos` bucket under random names at the top level,
 * so a photo's link never says who posted it. Each student can only list and delete their own.
 */
const BUCKET = 'chat-photos'
const MB = 1024 * 1024
const bucket = () => supabase!.storage.from(BUCKET)

export const photoUrl = (name: string) => (supabase ? bucket().getPublicUrl(name).data.publicUrl : '')

const randomName = () => `${crypto.randomUUID().replace(/-/g, '')}.jpg`

/** Shrinks a photo to a JPEG for Chat. Returns undefined when the browser can't read it. */
async function shrink(file: File): Promise<Blob | undefined> {
  try {
    const img = await createImageBitmap(file)
    const scale = Math.min(1, chatRules.photoMaxPx / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    img.close()
    return (await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', chatRules.photoQuality))) ?? undefined
  } catch {
    return undefined
  }
}

/** Uploads photos, returning their names, or a message saying why not. */
export async function uploadPhotos(files: File[]): Promise<{ names: string[]; error?: string }> {
  if (!supabase) return { names: [], error: 'Sign in to add photos.' }
  const names: string[] = []
  for (const f of files) {
    const blob = await shrink(f)
    if (!blob) return { names, error: 'One photo couldn’t be read. Try a JPEG or PNG.' }
    if (blob.size > chatRules.maxPhotoMB * MB) return { names, error: `A photo is over ${chatRules.maxPhotoMB} MB.` }
    const name = randomName()
    const { error } = await bucket().upload(name, blob, { contentType: 'image/jpeg', upsert: false })
    if (error) return { names, error: 'A photo couldn’t be uploaded. Try again.' }
    names.push(name)
  }
  return { names }
}

/** Deletes your own photos. Failures are ignored: the post is already gone. */
export async function removePhotos(names: string[]) {
  if (!supabase || !names.length) return
  await bucket().remove(names).catch(() => undefined)
}

/** Deletes every Chat photo this student uploaded (when they delete their account). */
export async function removeAllMyPhotos(): Promise<string | undefined> {
  if (!supabase) return undefined
  try {
    for (;;) {
      // the bucket only lists the student's own photos
      const { data, error } = await bucket().list('', { limit: 100 })
      if (error) throw error
      const names = (data ?? []).filter((o) => o.id).map((o) => o.name)
      if (!names.length) return undefined
      const { error: e } = await bucket().remove(names)
      if (e) throw e
    }
  } catch {
    return 'Your Chat photos couldn’t be deleted right now, so the account wasn’t deleted. Check your connection and try again.'
  }
}
