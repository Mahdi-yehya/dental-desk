import { invite, site } from '../../data/site'
import { showToast } from '../../lib/toast'
import { personalLink } from '../../lib/referral'

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

/** The link for a course's chat, or the front page, with the student's own invite code. */
export const inviteUrl = (courseCode?: string) => personalLink(courseCode ? `/chat/${courseCode}` : '/')

/**
 * Opens the phone's share sheet (WhatsApp, Instagram, Messages…) with a ready message.
 * Where there's no share sheet, the message and link are copied instead.
 */
export async function shareInvite(courseCode?: string): Promise<ShareResult> {
  const url = inviteUrl(courseCode)
  const text = courseCode ? invite.courseText(courseCode) : invite.text
  const data = { title: site.appName, text, url }
  if (typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data)
      return 'shared'
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
      // anything else: fall back to copying
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    showToast(invite.copied)
    return 'copied'
  } catch {
    showToast(`Couldn’t copy. The link is ${url}`)
    return 'failed'
  }
}
