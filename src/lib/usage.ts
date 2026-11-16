import { supabase } from './supabase'

/**
 * Counts how long a signed-in student uses the app, so the admin can see time in the app per day
 * (supabase/student-insights.sql). Only seconds are sent, never what was done.
 * Time counts while the app is on screen and someone touched it in the last few minutes,
 * so a phone left open on the desk doesn't count.
 */
const FLUSH_MS = 60_000
const IDLE_MS = 3 * 60_000

let started = false
let since: number | null = null
let lastInput = Date.now()
let pending = 0

function count() {
  const now = Date.now()
  if (since !== null && document.visibilityState === 'visible') {
    // only the stretch since the last check, and only up to a few minutes after the last touch
    const until = Math.min(now, lastInput + IDLE_MS)
    if (until > since) pending += (until - since) / 1000
  }
  since = document.visibilityState === 'visible' ? now : null
}

async function flush() {
  count()
  const seconds = Math.round(Math.min(pending, 120))
  if (!supabase || seconds < 5) return
  const { data } = await supabase.auth.getSession()
  if (!data.session) {
    pending = 0
    return
  }
  pending -= seconds
  const { error } = await supabase.rpc('track_usage', { p_seconds: seconds })
  if (error) pending = Math.min(pending + seconds, 120) // try again next minute
}

export function startUsageTracking() {
  if (started || !supabase || typeof document === 'undefined') return
  started = true
  since = document.visibilityState === 'visible' ? Date.now() : null
  const touched = () => {
    const now = Date.now()
    // coming back from idle: start counting from now, not from when they left
    if (now - lastInput > IDLE_MS) since = document.visibilityState === 'visible' ? now : null
    lastInput = now
  }
  for (const e of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(e, touched, { passive: true })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      since = Date.now()
      lastInput = Date.now()
    } else void flush()
  })
  setInterval(() => void flush(), FLUSH_MS)
}
