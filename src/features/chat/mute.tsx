import { useEffect, useSyncExternalStore } from 'react'
import { VolumeX } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useSync } from '../../lib/sync'

/**
 * Whether the signed-in student is muted from posting in Chat, until when, and why.
 * The database blocks their posts anyway; this is so they see a clear note instead of an error.
 */
export interface Mute {
  until: string | null
  reason: string | null
}

let state: { userId?: string; mute: Mute | null } = { mute: null }
const listeners = new Set<() => void>()
const set = (patch: Partial<typeof state>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export async function refreshMute() {
  if (!supabase || !state.userId) return
  const { data } = await supabase.from('chat_mutes').select('until, reason').eq('user_id', state.userId).maybeSingle()
  const active = data && (!data.until || Date.parse(data.until) > Date.now()) ? (data as Mute) : null
  set({ mute: active })
}

export function useMyMute(): Mute | null {
  const { userId } = useSync()
  useEffect(() => {
    if (userId === state.userId) return
    set({ userId, mute: null })
    if (userId) refreshMute()
  }, [userId])
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => state,
  )
  // a mute that ran out while the app was open is over
  return s.mute && (!s.mute.until || Date.parse(s.mute.until) > Date.now()) ? s.mute : null
}

export const muteText = (m: Mute) =>
  m.until ? `You can’t post in Chat until ${new Date(m.until).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}.` : 'You can’t post in Chat for now.'

/** Shown where the post or message box would be. */
export function MutedNotice({ mute, className }: { mute: Mute; className?: string }) {
  return (
    <div className={className}>
      <div className="mx-auto flex max-w-2xl items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
        <VolumeX size={17} className="mt-0.5 shrink-0 text-muted" />
        <p>
          <span className="font-semibold">{muteText(mute)}</span>
          {mute.reason && <span className="block text-muted">Reason: {mute.reason}</span>}
          <span className="block text-xs text-muted">You can still read everything.</span>
        </p>
      </div>
    </div>
  )
}
